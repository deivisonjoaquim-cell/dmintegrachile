import type { Case, Lead, PaidConsultancyModality } from '../types/domain';

export interface SelectOptionItem {
  value: string;
  label: string;
  hint?: string;
  group?: string;
}

export interface BudgetPresetItem {
  id: string;
  label: string;
  modalidade: PaidConsultancyModality;
  descricao: string;
  etapas: string;
  honorarios: number;
  taxasEstimadas: number;
}

export const ESTADOS_CIVIS_OPTIONS: SelectOptionItem[] = [
  { value: 'Solteiro(a)', label: 'Solteiro(a)' },
  { value: 'Casado(a)', label: 'Casado(a)' },
  { value: 'União Estável', label: 'União Estável' },
  { value: 'Divorciado(a)', label: 'Divorciado(a)' },
  { value: 'Viúvo(a)', label: 'Viúvo(a)' },
  { value: 'Separado(a) judicialmente', label: 'Separado(a) judicialmente' },
];

export const NACIONALIDADES_OPTIONS: SelectOptionItem[] = [
  { value: 'Brasileira', label: 'Brasileira', group: 'Mercosul' },
  { value: 'Argentina', label: 'Argentina', group: 'Mercosul' },
  { value: 'Uruguaia', label: 'Uruguaia', group: 'Mercosul' },
  { value: 'Paraguaia', label: 'Paraguaia', group: 'Mercosul' },
  { value: 'Boliviana', label: 'Boliviana', group: 'Mercosul' },
  { value: 'Chilena', label: 'Chilena', group: 'América do Sul' },
  { value: 'Colombiana', label: 'Colombiana', group: 'América do Sul' },
  { value: 'Peruana', label: 'Peruana', group: 'América do Sul' },
  { value: 'Venezuelana', label: 'Venezuelana', group: 'América do Sul' },
  { value: 'Portuguesa', label: 'Portuguesa', group: 'Europa' },
  { value: 'Italiana', label: 'Italiana', group: 'Europa' },
  { value: 'Espanhola', label: 'Espanhola', group: 'Europa' },
  { value: 'Norte-americana', label: 'Norte-americana', group: 'Outros' },
];

export const ESCOLARIDADES_OPTIONS: SelectOptionItem[] = [
  { value: 'Ensino Médio Completo', label: 'Ensino Médio Completo' },
  { value: 'Ensino Técnico', label: 'Ensino Técnico' },
  { value: 'Superior Incompleto', label: 'Superior Incompleto' },
  { value: 'Superior Completo', label: 'Superior Completo' },
  { value: 'Pós-Graduação / MBA', label: 'Pós-Graduação / MBA' },
  { value: 'Mestrado', label: 'Mestrado' },
  { value: 'Doutorado', label: 'Doutorado' },
];

export const PROFISSOES_OPTIONS: SelectOptionItem[] = [
  { value: 'Engenheiro(a) de Software / TI', label: 'Engenheiro(a) de Software / TI', group: 'Tecnologia' },
  { value: 'Analista / Desenvolvedor(a) de Sistemas', label: 'Analista / Desenvolvedor(a) de Sistemas', group: 'Tecnologia' },
  { value: 'Product Manager / UX Designer', label: 'Product Manager / UX Designer', group: 'Tecnologia' },
  { value: 'Empresário(a) / Empreendedor(a)', label: 'Empresário(a) / Empreendedor(a)', group: 'Negócios' },
  { value: 'Administrador(a) / Gestor(a)', label: 'Administrador(a) / Gestor(a)', group: 'Negócios' },
  { value: 'Contador(a) / Financeiro', label: 'Contador(a) / Financeiro', group: 'Negócios' },
  { value: 'Consultor(a) / Profissional Autônomo', label: 'Consultor(a) / Profissional Autônomo', group: 'Negócios' },
  { value: 'Marketing / Comunicação', label: 'Marketing / Comunicação', group: 'Negócios' },
  { value: 'Engenheiro(a) Civil / Produção / Minas', label: 'Engenheiro(a) Civil / Produção / Minas', group: 'Engenharia' },
  { value: 'Arquiteto(a) / Urbanista', label: 'Arquiteto(a) / Urbanista', group: 'Engenharia' },
  { value: 'Médico(a) / Profissional de Saúde', label: 'Médico(a) / Profissional de Saúde', group: 'Saúde' },
  { value: 'Enfermeiro(a) / Fisioterapeuta / Psicólogo(a)', label: 'Enfermeiro(a) / Fisioterapeuta / Psicólogo(a)', group: 'Saúde' },
  { value: 'Advogado(a) / Jurídico', label: 'Advogado(a) / Jurídico', group: 'Serviços' },
  { value: 'Professor(a) / Pesquisador(a)', label: 'Professor(a) / Pesquisador(a)', group: 'Educação' },
  { value: 'Estudante Universitário / Pós', label: 'Estudante Universitário / Pós', group: 'Educação' },
  { value: 'Aposentado(a) / Pensionista', label: 'Aposentado(a) / Pensionista', group: 'Renda Passiva' },
  { value: 'Investidor(a) / Rentista', label: 'Investidor(a) / Rentista', group: 'Renda Passiva' },
  { value: 'Gastronomia / Hotelaria / Turismo', label: 'Gastronomia / Hotelaria / Turismo', group: 'Serviços' },
  { value: 'Comércio / Vendas', label: 'Comércio / Vendas', group: 'Serviços' },
];

export const ORIGENS_RENDA_OPTIONS: SelectOptionItem[] = [
  { value: 'Salário CLT / Emprego Formal', label: 'Salário CLT / Formal' },
  { value: 'Trabalho Remoto Exterior (PJ / Invoice)', label: 'Remoto Exterior (PJ)' },
  { value: 'Pró-labore / Empresa Própria', label: 'Empresa Própria / Pró-labore' },
  { value: 'Prestação de Serviços Autônomos', label: 'Autônomo / Liberal' },
  { value: 'Aposentadoria / Pensão (INSS / Privada)', label: 'Aposentadoria / Pensão' },
  { value: 'Rendimentos / Aluguéis / Investimentos', label: 'Rendimentos / Aluguéis' },
  { value: 'Contrato de Trabalho no Chile', label: 'Contrato de Trabalho no Chile' },
  { value: 'Apoio Familiar / Bolsa de Estudos', label: 'Apoio Familiar / Bolsa' },
];

export const OBJETIVOS_CHILE_OPTIONS: SelectOptionItem[] = [
  { value: 'Morar e trabalhar no Chile (Acordo Mercosul)', label: 'Morar e trabalhar (Mercosul)' },
  { value: 'Trabalho remoto / Nômade digital', label: 'Trabalho remoto / Nômade' },
  { value: 'Oferta de emprego em empresa chilena', label: 'Emprego em empresa chilena' },
  { value: 'Empreender / Abrir empresa SpA no Chile', label: 'Empreender / Investir' },
  { value: 'Reunificação familiar (cônjuge ou filhos)', label: 'Reunificação familiar' },
  { value: 'Estudos universitários / Pós-graduação', label: 'Estudos / Pós-graduação' },
  { value: 'Aposentadoria / Viver de renda passiva', label: 'Aposentadoria / Renda' },
  { value: 'Renovação / Residência Definitiva', label: 'Renovação / Definitiva' },
];

export const IDIOMAS_OPTIONS: SelectOptionItem[] = [
  { value: 'Português (nativo)', label: 'Português (nativo)' },
  { value: 'Português + Espanhol básico', label: 'Português + Espanhol básico' },
  { value: 'Português + Espanhol intermediário', label: 'Português + Espanhol intermediário' },
  { value: 'Português + Espanhol fluente', label: 'Português + Espanhol fluente' },
  { value: 'Português + Espanhol + Inglês', label: 'Português + Espanhol + Inglês' },
  { value: 'Português + Inglês fluente', label: 'Português + Inglês fluente' },
];

export const CIDADES_UF_OPTIONS: SelectOptionItem[] = [
  { value: 'São Paulo/SP', label: 'São Paulo / SP', group: 'Brasil' },
  { value: 'Rio de Janeiro/RJ', label: 'Rio de Janeiro / RJ', group: 'Brasil' },
  { value: 'Curitiba/PR', label: 'Curitiba / PR', group: 'Brasil' },
  { value: 'Porto Alegre/RS', label: 'Porto Alegre / RS', group: 'Brasil' },
  { value: 'Florianópolis/SC', label: 'Florianópolis / SC', group: 'Brasil' },
  { value: 'Belo Horizonte/MG', label: 'Belo Horizonte / MG', group: 'Brasil' },
  { value: 'Brasília/DF', label: 'Brasília / DF', group: 'Brasil' },
  { value: 'Campinas/SP', label: 'Campinas / SP', group: 'Brasil' },
  { value: 'Salvador/BA', label: 'Salvador / BA', group: 'Brasil' },
  { value: 'Recife/PE', label: 'Recife / PE', group: 'Brasil' },
  { value: 'Fortaleza/CE', label: 'Fortaleza / CE', group: 'Brasil' },
  { value: 'Goiânia/GO', label: 'Goiânia / GO', group: 'Brasil' },
  { value: 'Vitória/ES', label: 'Vitória / ES', group: 'Brasil' },
  { value: 'Santiago, RM (Chile)', label: 'Santiago, RM (Chile)', group: 'Chile' },
  { value: 'Providencia / Las Condes, Santiago', label: 'Providencia / Las Condes (Chile)', group: 'Chile' },
  { value: 'Viña del Mar / Valparaíso (Chile)', label: 'Viña del Mar / Valparaíso (Chile)', group: 'Chile' },
  { value: 'Concepción (Chile)', label: 'Concepción (Chile)', group: 'Chile' },
  { value: 'Puerto Varas / Puerto Montt (Chile)', label: 'Puerto Varas / Puerto Montt (Chile)', group: 'Chile' },
  { value: 'La Serena / Antofagasta (Chile)', label: 'La Serena / Antofagasta (Chile)', group: 'Chile' },
];

export const ORGAOS_EMISSORES_OPTIONS: SelectOptionItem[] = [
  { value: 'Polícia Federal (BR)', label: 'Polícia Federal (BR)', group: 'Brasil' },
  { value: 'Cartório de Registro Civil (RCPN)', label: 'Cartório de Registro Civil (RCPN)', group: 'Brasil' },
  { value: 'Cartório de Notas / Apostila CNJ', label: 'Cartório de Notas / Apostila CNJ', group: 'Brasil' },
  { value: 'Receita Federal do Brasil', label: 'Receita Federal do Brasil', group: 'Brasil' },
  { value: 'Secretaria de Segurança Pública (SSP)', label: 'Secretaria de Segurança Pública (SSP)', group: 'Brasil' },
  { value: 'Tradutor Público Juramentado', label: 'Tradutor Público Juramentado', group: 'Brasil' },
  { value: 'INSS / Instituição Bancária', label: 'INSS / Instituição Bancária', group: 'Brasil' },
  { value: 'SERMIG (Chile)', label: 'SERMIG — Servicio Nacional de Migraciones', group: 'Chile' },
  { value: 'Registro Civil e Identificación (Chile)', label: 'Registro Civil (Chile)', group: 'Chile' },
  { value: 'PDI — Policía de Investigaciones (Chile)', label: 'PDI (Chile)', group: 'Chile' },
  { value: 'Notaría Pública (Chile)', label: 'Notaría Pública (Chile)', group: 'Chile' },
  { value: 'SII — Servicio de Impuestos Internos', label: 'SII (Chile)', group: 'Chile' },
];

export const DOCUMENTOS_EXTRAS_OPTIONS: SelectOptionItem[] = [
  { value: 'Passaporte vigente (página biográfica colorida)', label: 'Passaporte vigente (página biográfica)' },
  { value: 'Certidão de Antecedentes Criminais da Polícia Federal (Apostilada)', label: 'Antecedentes Criminais PF (Apostilada)' },
  { value: 'Certidão de Nascimento Inteiro Teor (Apostilada)', label: 'Certidão de Nascimento (Apostilada)' },
  { value: 'Certidão de Casamento / União Estável (Apostilada)', label: 'Certidão de Casamento / União Estável' },
  { value: 'Foto 3x4 / Padrão SERMIG fundo branco', label: 'Foto Padrão SERMIG fundo branco' },
  { value: 'Comprovante de residência atual', label: 'Comprovante de residência atual' },
  { value: 'Contrato de trabalho notariado no Chile', label: 'Contrato de trabalho notariado (CL)' },
  { value: 'Comprovação de renda / extratos bancários (3 a 6 meses)', label: 'Comprovação de renda / extratos' },
  { value: 'Carta de matrícula / aceitação universitária', label: 'Carta de matrícula universitária' },
  { value: 'Autorização de viagem e residência para menor (Apostilada)', label: 'Autorização de menor (Apostilada)' },
  { value: 'Certificado de Vigencia / Estampado Electrónico', label: 'Estampado Electrónico / Vigência' },
  { value: 'Tarjeta Única Migratoria (PDI)', label: 'Tarjeta Única Migratoria (PDI)' },
];

export const MOTIVOS_REPROVACAO_DOC_OPTIONS: SelectOptionItem[] = [
  { value: 'Antecedentes da Polícia Federal com mais de 60 dias ou próximos do vencimento', label: 'Antecedentes PF vencidos (>60 dias)' },
  { value: 'Falta Apostila de Haia (CNJ) no documento ou verso não digitalizado', label: 'Falta Apostila de Haia / verso' },
  { value: 'Arquivo ilegível, cortado, com reflexo ou resolução insuficiente', label: 'Arquivo ilegível ou cortado' },
  { value: 'Falta tradução juramentada para o espanhol', label: 'Falta tradução juramentada' },
  { value: 'Passaporte com validade inferior a 12 meses ou página incompleta', label: 'Passaporte curto ou incompleto' },
  { value: 'Nome ou dados divergentes em relação ao passaporte', label: 'Divergência de dados / grafia' },
  { value: 'Formato incompatível — enviar em PDF colorido único até 2 MB', label: 'Formato incorreto (enviar PDF)' },
];

export const MOTIVOS_PERDA_LEAD_OPTIONS: SelectOptionItem[] = [
  { value: 'Adiou o plano de mudança para o Chile', label: 'Adiou a mudança' },
  { value: 'Optou por conduzir o processo sozinho', label: 'Fará por conta própria' },
  { value: 'Orçamento fora da capacidade atual', label: 'Questão financeira / preço' },
  { value: 'Sem retorno após tentativas de contato', label: 'Sem retorno (no-show)' },
  { value: 'Inelegível no momento (restrição migratória / documentos)', label: 'Inelegível no momento' },
  { value: 'Fechou com outra assessoria', label: 'Fechou com concorrente' },
];

export const DESPACHOS_SERMIG_PRESETS: SelectOptionItem[] = [
  { value: 'Protocolo enviado no portal SERMIG com dossiê conferido e recibo anexado.', label: 'Protocolo enviado no SERMIG' },
  { value: 'Pedido avançou para etapa de Análise de Admissibilidade no SERMIG.', label: 'Em análise de admissibilidade' },
  { value: 'SERMIG emitiu requerimento de documento complementar (prazo 10 dias úteis).', label: 'Requerimento recebido (10d úteis)' },
  { value: 'Resposta ao requerimento protocolada dentro do prazo legal.', label: 'Requerimento respondido' },
  { value: 'Resolução de aprovação publicada — liberado pagamento de taxa para Estampado Electrónico.', label: 'Visto aprovado · taxa liberada' },
  { value: 'Estampado Electrónico emitido e enviado ao cliente no Portal.', label: 'Estampado Electrónico emitido' },
  { value: 'Agendamento no Registro Civil orientado para emissão da Cédula (RUT).', label: 'Orientação Registro Civil / RUT' },
];

export const MOTIVOS_ENCERRAMENTO_OPTIONS: SelectOptionItem[] = [
  { value: 'Visto aprovado, Estampado Electrónico emitido e Cédula (RUT) concluída com sucesso.', label: 'Concluído · Visto e RUT emitidos' },
  { value: 'Protocolo SERMIG e Estampado concluídos conforme escopo da Consultoria Orientativa.', label: 'Concluído · Consultoria Orientativa' },
  { value: 'Renovação / Residência Definitiva deferida e finalizada.', label: 'Concluído · Renovação/Definitiva' },
  { value: 'Desistência formal solicitada pelo cliente antes do protocolo.', label: 'Desistência formal do cliente' },
  { value: 'Encerramento por inatividade prolongada após notificações.', label: 'Inatividade prolongada' },
];

export const TAREFAS_PRESETS: SelectOptionItem[] = [
  { value: 'Conferir dossiê e validade dos Antecedentes PF (regra 60 dias)', label: 'Conferir dossiê e Antecedentes PF' },
  { value: 'Validar Apostila de Haia e traduções juramentadas', label: 'Validar Apostila e traduções' },
  { value: 'Realizar protocolo oficial no portal SERMIG', label: 'Protocolar pedido no SERMIG' },
  { value: 'Acompanhar status do protocolo e notificações no SERMIG', label: 'Consultar andamento no SERMIG' },
  { value: 'Emitir contrato A4 e liberar assinatura no Portal do Cliente', label: 'Emitir contrato e liberar Portal' },
  { value: 'Orientar emissão do Estampado Electrónico e agendamento do RUT', label: 'Orientar Estampado e RUT' },
  { value: 'Fazer follow-up de documentos pendentes com o cliente', label: 'Cobrar documentos pendentes' },
];

export const PRAZOS_SERMIG_PRESETS: SelectOptionItem[] = [
  { value: 'Validade dos Antecedentes Criminais PF (limite 60 dias)', label: 'Validade Antecedentes PF (60d)' },
  { value: 'Prazo limite de entrada no Chile após Estampado (90 dias)', label: 'Entrada no Chile (90 dias)' },
  { value: 'Prazo de resposta a requerimento SERMIG (10 dias úteis)', label: 'Resposta requerimento SERMIG (10d)' },
  { value: 'Janela de solicitação de Residência Definitiva (últimos 90 dias)', label: 'Janela Residência Definitiva (90d)' },
  { value: 'Vencimento do Passaporte (< 12 meses)', label: 'Vencimento de Passaporte' },
  { value: 'Agendamento Registro Civil (emissão Cédula / RUT em 30 dias)', label: 'Agendamento Registro Civil / RUT' },
];

export const REUNIOES_PAUTAS_PRESETS: SelectOptionItem[] = [
  { value: 'Reunião de Diagnóstico e Definição de Rota Migratória', label: 'Diagnóstico e Rota Migratória' },
  { value: 'Onboarding e Explicação do Checklist + Cronograma Reverso', label: 'Onboarding e Checklist' },
  { value: 'Conferência Final do Dossiê Pré-Protocolo SERMIG', label: 'Conferência Pré-Protocolo' },
  { value: 'Orientação de Chegada ao Chile, Estampado e Emissão do RUT', label: 'Chegada ao Chile e RUT' },
  { value: 'Alinhamento sobre Exigência / Requerimento do SERMIG', label: 'Alinhamento de Requerimento' },
  { value: 'Planejamento de Renovação ou Residência Definitiva', label: 'Renovação / Definitiva' },
];

export const NOTIFICACOES_PORTAL_PRESETS: SelectOptionItem[] = [
  {
    value: 'Novo andamento no seu processo SERMIG — confira os detalhes no Portal.',
    label: 'Atualização de andamento SERMIG',
    hint: 'Andamento no SERMIG',
  },
  {
    value: 'Seu documento foi analisado pela equipe técnica. Verifique o status no checklist do Portal.',
    label: 'Documento conferido no checklist',
    hint: 'Conferência documental',
  },
  {
    value: 'Novo documento oficial disponível para leitura e assinatura eletrônica no seu Portal.',
    label: 'Documento pronto para assinatura',
    hint: 'Assinatura pendente',
  },
  {
    value: 'Atenção ao prazo de validade da sua documentação (regra de 60 dias).',
    label: 'Alerta de validade documental',
    hint: 'Alerta de prazo',
  },
  {
    value: 'Parabéns! Seu visto foi aprovado. Confira as orientações de Estampado e RUT no Portal.',
    label: 'Visto aprovado · Próximos passos',
    hint: 'Visto aprovado',
  },
];

export const FORMAS_PAGAMENTO_OPTIONS: SelectOptionItem[] = [
  { value: 'Pix', label: 'Pix' },
  { value: 'Cartão de Crédito', label: 'Cartão de Crédito' },
  { value: 'Transferência Bancária (BR)', label: 'Transferência (BR)' },
  { value: 'Transferência Bancária (Chile)', label: 'Transferência (CL)' },
  { value: 'Wise / Remessa Internacional', label: 'Wise / Remessa' },
  { value: '50% na assinatura + 50% no protocolo SERMIG (Pix)', label: '50% Assinatura + 50% Protocolo' },
];

export const DESCRICOES_FINANCEIRAS_OPTIONS: SelectOptionItem[] = [
  { value: 'Honorários Assessoria Migratória — Parcela 1 (Entrada)', label: 'Honorários — Parcela 1 (Entrada)' },
  { value: 'Honorários Assessoria Migratória — Parcela 2 (Protocolo SERMIG)', label: 'Honorários — Parcela 2 (Protocolo)' },
  { value: 'Honorários Consultoria Orientativa — Quitação Integral', label: 'Consultoria Orientativa (Integral)' },
  { value: 'Honorários Consultoria Completa — Quitação Integral', label: 'Consultoria Completa (Integral)' },
  { value: 'Honorários Dependente Adicional (Cônjuge / Filho)', label: 'Dependente Adicional' },
  { value: 'Honorários Renovação / Residência Definitiva', label: 'Renovação / Definitiva' },
  { value: 'Reembolso de Taxas / Cartório / Tradução', label: 'Reembolso de Taxas / Tradução' },
];

export const BUDGET_PRESETS: BudgetPresetItem[] = [
  {
    id: 'mercosul_completa',
    label: 'Mercosul · Consultoria Completa',
    modalidade: 'completa',
    descricao: 'Assessoria Migratória Completa (Visto Residência Temporal Mercosul + Estampado + Orientação RUT)',
    etapas: 'Etapas 1–4',
    honorarios: 3600,
    taxasEstimadas: 750,
  },
  {
    id: 'orientativa_padrao',
    label: 'Consultoria Orientativa (Revisão & Estratégia)',
    modalidade: 'orientativa',
    descricao: 'Consultoria Orientativa: estratégia documental, revisão técnica completa e roteiro SERMIG',
    etapas: 'Etapas 1–2',
    honorarios: 1850,
    taxasEstimadas: 750,
  },
  {
    id: 'dependente_extra',
    label: 'Dependente Adicional (Família)',
    modalidade: 'completa',
    descricao: 'Inclusão e protocolo de dependente familiar vinculado ao titular (cônjuge ou filho)',
    etapas: 'Vínculo Familiar',
    honorarios: 1200,
    taxasEstimadas: 450,
  },
  {
    id: 'definitiva_renovacao',
    label: 'Residência Definitiva / Prorrogação',
    modalidade: 'completa',
    descricao: 'Preparação documental, cálculo de permanência e protocolo de Residência Definitiva no SERMIG',
    etapas: 'Pós-Temporal',
    honorarios: 2900,
    taxasEstimadas: 600,
  },
];

export const STATUS_SERMIG_OPTIONS: Array<{ value: Case['statusSermig']; label: string }> = [
  { value: 'Não protocolado', label: 'Não protocolado' },
  { value: 'Em trâmite', label: 'Em trâmite' },
  { value: 'Requerimento de documentos', label: 'Requerimento' },
  { value: 'Aprovado', label: 'Aprovado' },
  { value: 'Em recurso', label: 'Em recurso' },
  { value: 'Rejeitado', label: 'Rejeitado' },
];

export const LEAD_STATUS_OPTIONS: Array<{ value: Lead['statusFunil']; label: string }> = [
  { value: 'Novo', label: 'Novo' },
  { value: 'Contatado', label: 'Contatado' },
  { value: 'Diagnóstico Agendado', label: 'Diag. Agendado' },
  { value: 'Orçamento Enviado', label: 'Orç. Enviado' },
  { value: 'Fechado', label: 'Fechado' },
  { value: 'Perdido', label: 'Perdido' },
];

export const PRIORIDADE_OPTIONS: Array<{ value: 'Baixa' | 'Média' | 'Alta' | 'Urgente'; label: string }> = [
  { value: 'Baixa', label: 'Baixa' },
  { value: 'Média', label: 'Média' },
  { value: 'Alta', label: 'Alta' },
  { value: 'Urgente', label: 'Urgente' },
];

export const TIPO_SERVICO_OPTIONS: Case['tipoServico'][] = [
  'Residência Temporal',
  'Residência Definitiva',
  'Prorrogação',
  'Mudança de Subcategoria',
  'Ratificação',
  'Relocation Completo',
  'Outro',
];

export const PARENTESCO_OPTIONS: Array<'Cônjuge' | 'Companheiro(a)' | 'Filho(a)' | 'Enteado(a)' | 'Pai/Mãe' | 'Outro'> = [
  'Cônjuge',
  'Companheiro(a)',
  'Filho(a)',
  'Enteado(a)',
  'Pai/Mãe',
  'Outro',
];

export function stripAccents(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function filterCatalogOptions(options: SelectOptionItem[], query: string): SelectOptionItem[] {
  const needle = stripAccents(query);
  if (!needle) return options;
  return options.filter((opt) => {
    const hay = stripAccents(`${opt.label} ${opt.value} ${opt.hint || ''} ${opt.group || ''}`);
    return hay.includes(needle);
  });
}

export function isPresetValue(options: SelectOptionItem[], value?: string): boolean {
  if (!value || !value.trim()) return true;
  const norm = value.trim();
  return options.some((opt) => opt.value === norm);
}

export function normalizeSelectOrOther(selectedValue: string, customText: string, otherToken = '__OUTRO__'): string {
  if (selectedValue === otherToken) {
    return customText.trim();
  }
  return selectedValue.trim();
}

export function suggestCaseTitle(
  clientName: string,
  tipoServico: Case['tipoServico'],
  visaCategoryName?: string,
): string {
  const cleanName = clientName.trim();
  const suffix = visaCategoryName?.trim()
    ? `${tipoServico} (${visaCategoryName.trim()})`
    : tipoServico;
  if (!cleanName) return suffix;
  return `${cleanName} — ${suffix}`;
}

export interface OnboardingWizardDraft {
  nomeCompleto: string;
  email: string;
  whatsapp: string;
  cpf: string;
  dataNascimento?: string;
  cidadeUf: string;
  nacionalidade: string;
  estadoCivil: string;
  profissao: string;
  escolaridade: string;
  origemRenda: string;
  objetivoChile: string;
  preferenciaContato: 'WhatsApp' | 'E-mail' | 'Ligação';
  passaporteNumero: string;
  passaporteValidade: string;
  criarProcesso: boolean;
  tipoServico: Case['tipoServico'];
  visaCategoryId: string;
  tituloProcesso: string;
  modalidadeConsultoria: PaidConsultancyModality;
  prioridade: Case['prioridade'];
  consultorId: string;
  liberarPortal: boolean;
  gerarChecklistInicial: boolean;
}

export function validateOnboardingWizardStep(
  step: 1 | 2 | 3,
  draft: OnboardingWizardDraft,
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (step === 1) {
    if (!draft.nomeCompleto.trim() || draft.nomeCompleto.trim().length < 3) {
      errors.nomeCompleto = 'Informe o nome completo do cliente.';
    }
    if (!draft.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
      errors.email = 'Informe um e-mail válido.';
    }
    if (!draft.whatsapp.trim() || draft.whatsapp.replace(/\D/g, '').length < 8) {
      errors.whatsapp = 'Informe o WhatsApp com DDD.';
    }
  } else if (step === 3 && draft.criarProcesso) {
    if (!draft.tituloProcesso.trim()) {
      errors.tituloProcesso = 'Informe o título do processo.';
    }
  }
  return errors;
}

export function addDaysToIsoDate(isoDate: string | undefined, days: number, fallbackTodayIso?: string): string {
  const baseStr = isoDate && /^\d{4}-\d{2}-\d{2}/.test(isoDate)
    ? isoDate.slice(0, 10)
    : fallbackTodayIso || new Date().toISOString().slice(0, 10);
  const [y, m, d] = baseStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export const STATUS_DOCUMENTO_OPTIONS: SelectOptionItem[] = [
  { value: 'Pendente', label: 'Pendente' },
  { value: 'Enviado', label: 'Enviado' },
  { value: 'Em análise', label: 'Em análise' },
  { value: 'Aprovado', label: 'Aprovado' },
  { value: 'Reprovado', label: 'Reprovado' },
  { value: 'Vencido', label: 'Vencido' },
];

export const PRAZO_CATEGORIA_OPTIONS: SelectOptionItem[] = [
  { value: 'Prazo Legal 6 Meses SERMIG', label: 'Prazo Legal 6 Meses SERMIG', group: 'SERMIG' },
  { value: 'Resposta Requerimento/Recurso', label: 'Resposta Requerimento/Recurso', group: 'SERMIG' },
  { value: 'Entrada no Chile 90d', label: 'Entrada no Chile (90d)', group: 'Residência' },
  { value: 'Janela Prorrogação', label: 'Janela de Prorrogação', group: 'Residência' },
  { value: 'Elegibilidade Definitiva', label: 'Elegibilidade Definitiva', group: 'Residência' },
  { value: 'Vencimento Cédula', label: 'Vencimento Cédula / RUT', group: 'Documentos' },
  { value: 'Validade Documento', label: 'Validade de Documento (60d)', group: 'Documentos' },
  { value: 'Validade Passaporte', label: 'Validade de Passaporte', group: 'Documentos' },
  { value: 'Parcela/Reunião', label: 'Parcela / Reunião', group: 'Comercial' },
];

export const AGENDAMENTO_TIPO_OPTIONS: SelectOptionItem[] = [
  { value: 'Diagnóstico', label: 'Diagnóstico' },
  { value: 'Reunião de Onboarding', label: 'Onboarding' },
  { value: 'Conferência Documental', label: 'Conferência Doc.' },
  { value: 'Acompanhamento', label: 'Acompanhamento' },
  { value: 'Outro', label: 'Outro' },
];

export const AGENDAMENTO_STATUS_OPTIONS: SelectOptionItem[] = [
  { value: 'Agendado', label: 'Agendado' },
  { value: 'Confirmado', label: 'Confirmado' },
  { value: 'Realizado', label: 'Realizado' },
  { value: 'Cancelado', label: 'Cancelado' },
];

export const FINANCEIRO_TIPO_OPTIONS: SelectOptionItem[] = [
  { value: 'Honorários', label: 'Honorários' },
  { value: 'Taxa SERMIG', label: 'Taxa SERMIG' },
  { value: 'Apostila/Tradução', label: 'Apostila/Tradução' },
  { value: 'Despachante/Outros', label: 'Despachante/Outros' },
];

export const FINANCEIRO_STATUS_OPTIONS: SelectOptionItem[] = [
  { value: 'Pendente', label: 'Pendente' },
  { value: 'Pago', label: 'Pago' },
  { value: 'Atrasado', label: 'Atrasado' },
];

export const MOEDA_OPTIONS: SelectOptionItem[] = [
  { value: 'BRL', label: 'BRL (R$)' },
  { value: 'USD', label: 'USD ($)' },
  { value: 'CLP', label: 'CLP ($)' },
];

export const PARCELAMENTO_OPTIONS: SelectOptionItem[] = [
  { value: '1', label: '1x' },
  { value: '2', label: '2x' },
  { value: '3', label: '3x' },
  { value: '4', label: '4x' },
  { value: '6', label: '6x' },
  { value: '10', label: '10x' },
  { value: '12', label: '12x' },
];

export const BUDGET_STATUS_OPTIONS: SelectOptionItem[] = [
  { value: 'Enviado ao Cliente', label: 'Enviado (Portal)' },
  { value: 'Rascunho', label: 'Rascunho interno' },
  { value: 'Aprovado', label: 'Aprovado' },
];

export const BUDGET_TIPO_COBRANCA_OPTIONS: SelectOptionItem[] = [
  { value: 'Por Etapa Realizada', label: 'Por Etapa' },
  { value: 'Por Serviço Escolhido', label: 'Por Serviço' },
  { value: 'Pacote Completo', label: 'Pacote Completo' },
];

export const BUDGET_CONDICOES_PRESETS: SelectOptionItem[] = [
  { value: '50% na assinatura do contrato e 50% no protocolo SERMIG (Pix ou transferência).', label: '50% assinatura + 50% protocolo' },
  { value: 'Pagamento integral via Pix com 5% de desconto sobre honorários.', label: 'À vista Pix (5% desc.)' },
  { value: 'Parcelamento em até 3x iguais mensais sem juros via Pix ou transferência.', label: '3x mensais sem juros' },
  { value: 'Taxas oficiais SERMIG, apostilas e traduções pagas diretamente pelo titular.', label: 'Taxas por conta do titular' },
];

export const DOCUMENTO_CATEGORIA_OPTIONS: SelectOptionItem[] = [
  { value: 'Identidade', label: 'Identidade' },
  { value: 'Antecedentes', label: 'Antecedentes' },
  { value: 'Familiares', label: 'Familiares' },
  { value: 'Profissional/Financeiro', label: 'Profissional/Financeiro' },
  { value: 'Apostilas', label: 'Apostilas' },
  { value: 'Traduções', label: 'Traduções' },
  { value: 'Fotos', label: 'Fotos' },
  { value: 'Taxas', label: 'Taxas' },
];

export const DOCUMENTO_OBSERVACOES_PRESETS: SelectOptionItem[] = [
  { value: 'Solicitar em PDF colorido único até 2 MB, frente e verso legíveis.', label: 'PDF colorido até 2 MB' },
  { value: 'Atenção à validade máxima de 60 dias para protocolo no SERMIG.', label: 'Validade máx. 60 dias' },
  { value: 'Exige Apostila de Haia (CNJ) antes da tradução juramentada.', label: 'Apostilar antes de traduzir' },
  { value: 'Aguardando retorno do cliente pelo Portal.', label: 'Aguardando cliente' },
];

export const PARCEIRO_PAIS_OPTIONS: SelectOptionItem[] = [
  { value: 'Chile', label: 'Chile' },
  { value: 'Brasil', label: 'Brasil' },
  { value: 'Ambos', label: 'Brasil & Chile' },
];

export const PARCEIRO_NATUREZA_OPTIONS: SelectOptionItem[] = [
  { value: 'Pessoa Jurídica', label: 'Pessoa Jurídica' },
  { value: 'Pessoa Física', label: 'Pessoa Física' },
];

export const PARCEIRO_STATUS_OPTIONS: SelectOptionItem[] = [
  { value: 'Ativo/Indicado', label: 'Ativo/Indicado' },
  { value: 'Em Análise', label: 'Em Análise' },
  { value: 'Não Indicado/Suspenso', label: 'Suspenso' },
];

export const TAREFA_OBSERVACOES_PRESETS: SelectOptionItem[] = [
  { value: 'Conferir validade, legibilidade e verso do arquivo antes de aprovar.', label: 'Conferir arquivo e verso' },
  { value: 'Confirmar recebimento com o cliente via WhatsApp e atualizar Portal.', label: 'Avisar cliente no WhatsApp' },
  { value: 'Validar número de protocolo e anexar recibo oficial na ficha do caso.', label: 'Anexar recibo na ficha' },
  { value: 'Reunião online por Google Meet — link enviado por e-mail/WhatsApp.', label: 'Google Meet confirmado' },
];



