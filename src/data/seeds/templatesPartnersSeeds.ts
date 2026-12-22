import { DEFAULT_CONTRATO_TEMPLATE } from './empresaLegalSeeds';
import type {
  DiagnosticRuleVersion,
  DocumentTemplate,
  MessageTemplate,
  Partner,
  PartnerPublic,
} from "../../types/domain";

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

