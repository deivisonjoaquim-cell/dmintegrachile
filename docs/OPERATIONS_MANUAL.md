# Manual Operacional da Consultoria — D&M Integra Chile

Este guia consolida os procedimentos diários da equipe no **Painel da Consultoria (`/painel`)** e espelha integralmente o módulo interativo **Manual de Uso & Apresentações** disponível dentro do próprio sistema (acessível pelo botão **Manual de Uso** no cabeçalho do Painel ou no menu lateral em *Base & Sistema*).

---

## 1. Fluxo Operacional Cadenciado (Etapas 1 → 6)

O Painel ordena todas as telas operacionais exatamente na sequência real de atendimento de um cliente de imigração e relocation:

| Etapa | Módulo no Painel | Objetivo Principal | Critério de Passagem (Handoff) |
| :---: | :--- | :--- | :--- |
| **1** | **Triagem & Leads** | Qualificar diagnósticos e leads vindos de `/diagnostico` e `/ferramentas`; validar enquadramento na Ley 21.325. | Lead qualificado pronto para proposta comercial. |
| **2** | **Comercial & Contratos** | Emitir orçamento estruturado, gerar contrato oficial A4, monitorar assinatura digital e confirmar pagamento de honorários. | Proposta aprovada, contrato assinado e entrada confirmada. |
| **3** | **Clientes & Portal** | Completar cadastro CRM do titular e dependentes, definir modalidade (`orientativa` ou `completa`) e liberar o Portal do Cliente. | `portalLiberado = true` com e-mail Google do cliente validado. |
| **4** | **Documentação & Dossiê** | Gerir checklist por visto, validar datas de emissão (regra crítica de 60 dias para antecedentes/certidões) e montar pacote PDF. | Dossiê conferido, traduzido/apostilado e dentro da validade. |
| **5** | **Processos & SERMIG** | Registrar parecer técnico, protocolo SERMIG, acompanhar subsanaciones, estampado eletrônico, PDI e emissão do RUT. | Protocolo registrado e cliente notificado a cada marco. |
| **6** | **Prazos & Agenda** | Monitorar SLAs legais, vencimentos críticos, tarefas diárias da equipe e reuniões de alinhamento. | Zero prazos vencidos e próximas ações agendadas. |

---

## 2. Modalidades de Consultoria e Controle do Portal

### Consultoria Orientativa (`orientativa`)
- O cliente realiza o protocolo no portal do SERMIG sob orientação técnica da D&M Integra Chile.
- No Portal do Cliente (`/portal`), o sistema exibe automaticamente a **trilha orientativa de 6 etapas**, checklist na ordem correta de validade, revisão documental e chat com a equipe.

### Consultoria Completa (`completa`)
- A equipe executa o acompanhamento integral do processo do início ao fim.
- No Portal do Cliente (`/portal`), o sistema libera a **linha do tempo completa de 15 etapas**, do preparo inicial até o estampado, registro PDI e obtenção da cédula de identidade (RUT).

### Liberação do Portal & do Simulador SERMIG
1. Em **Etapa 3 · Clientes & Portal**, abra a ficha do cliente.
2. Confirme que o **e-mail cadastrado é exatamente o e-mail Google** que o cliente usará em `/acompanhar`.
3. Selecione a modalidade (`orientativa` ou `completa`) e ative **Liberar Portal do Cliente**.
4. Caso o atendimento inclua treinamento prático de preenchimento, ative também **Liberar Simulador SERMIG** na ficha do cliente (o simulador fica acessível tanto para a equipe no Painel quanto para o cliente autorizado no Portal).
5. Para suspender acesso (inadimplência, encerramento ou arquivamento), desative a chave de liberação — o bloqueio no Firestore é imediato.

---

## 3. Funil de Captação pelas 7 Ferramentas (`/ferramentas`)

Todas as 7 ferramentas públicas em `/ferramentas` estão conectadas ao CRM de leads:

1. **Pilar 01 — Visto & Segurança Jurídica**: *Radar Anti-Rejeição SERMIG*, *Planejador de Embarque* e *Checklist & Taxas Oficiais*.
2. **Pilar 02 — Cidades & Destino**: *Mapa do Chile (16 Cidades)* e *Descobridor de Cidade Ideal*.
3. **Pilar 03 — Finanças & Câmbio**: *Capital Total de Mudança* e *Poder de Compra R$ ↔ CLP* (com câmbio CLP/BRL e UF em tempo real).

Quando um visitante baixa o dossiê executivo em PDF em qualquer ferramenta, o lead entra automaticamente em **Triagem & Leads** com o contexto da simulação preenchida, permitindo abordagem consultiva personalizada.

---

## 4. Governança de Parceiros B2B

- **Entrada**: empresas interessadas se candidatam em `/seja-parceiro` (coleção `partnerProposals`).
- **Avaliação**: consultores/admins avaliam a proposta em *Base & Sistema → Parceiros*, podendo gerar parecer assistido por IA (`/api/ai/proposta`).
- **Publicação segura**: ao aprovar, os dados públicos (nome, cidade, especialidade, geolocalização e contato) são sincronizados em `partnersPublic` para exibição no mapa de `/parceiros`, enquanto acordos e percentuais de comissão permanecem isolados em `partners`.

---

## 5. Manual Interativo, Apostila & Apresentações Comerciais no Painel

Dentro de **Base & Sistema → Manual de Uso & Apresentações** (ou pelo botão **Manual de Uso** na barra superior do Painel), a equipe dispõe de:

- **Manual Interativo com Busca**: pesquisa instantânea por módulos, rotinas e dúvidas frequentes (FAQ operacional).
- **Checklist de Rotina Persistente**: progresso diário/semanal salvo automaticamente no navegador (`localStorage`), com opção de impressão direta.
- **Apostila Oficial em PDF**: exportação instantânea (`manual-uso-painel-dm-integra-chile.pdf`) contendo todas as etapas, regras de papéis, atalhos e FAQ.
- **Apresentações Comerciais Editáveis em PDF**:
  - *Apresentação para Clientes em Potencial* (proposta de valor, modalidades `orientativa` vs `completa` e benefícios do Portal).
  - *Apresentação para Parceiros B2B em Potencial* (modelo de parceria, vitrine geolocalizada e fluxo de indicações).

---

## 6. Rotina Recomendada da Equipe

### Rotina Diária (15 minutos no início do expediente)
1. Abrir **Hoje** para revisar alertas críticos de validade de documentos (janela de 60 dias) e mensagens não lidas do chat documental.
2. Qualificar novos registros em **Triagem & Leads** (incluindo dossiês PDF gerados em `/ferramentas`).
3. Conferir prazos do dia em **Prazos & Agenda** e atualizar o status de processos protocolados em **Processos & SERMIG**.

### Rotina Semanal (Sexta-feira)
1. Revisar o **Funil Kanban** para destravar propostas comerciais paradas há mais de 3 dias úteis.
2. Executar verificação online das fontes normativas em **Base Legal** (botão de verificação SERMIG/BCN).
3. Conferir saúde dos lembretes automáticos por e-mail (**Lembretes SMTP**) e integridade dos **Backups por Cliente** (perfil `admin`).
