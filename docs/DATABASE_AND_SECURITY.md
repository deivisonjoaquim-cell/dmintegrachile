# Banco de Dados (Firestore) & Modelo de Segurança

Este documento resume a estrutura de coleções definida em `firebase-blueprint.json` e o modelo de controle de acesso implementado em `firestore.rules`. Para a lista completa de invariantes formais e payloads de testes adversariais, consulte [`../security_spec.md`](../security_spec.md).

---

## 1. Coleções do Firestore por Domínio

### Governança, Usuários & Marca
- **`users` (`UserProfile`)**: perfil do usuário autenticado (`role`, `clientId`, status ativo e metadados de acesso).
- **`empresaConfig` (`EmpresaConfig`)**: identidade institucional da consultoria (razão social, CNPJ/RUT, cores `corPrimaria` / `corDestaque` / `corFundo`, `fontePrincipal`, links de contato e redes).
- **`bancarioConfig` (`BancarioConfig`)**: dados bancários e chaves de recebimento (**acesso restrito exclusivamente a `admin`**).
- **`siteContent` (`SiteContent`)**: textos institucionais, vídeos explicativos e banners configuráveis do site público.
- **`mediaAssets` (`MediaAsset`)**: catálogo de imagens e mídias institucionais.
- **`auditLogs` (`AuditLog`)** e **`adminActionLogs` (`AdminActionLog`)**: trilha imutável de auditoria operacional e ações administrativas sensíveis (somente append, sem edição/exclusão pelo cliente).

### Captação, Diagnóstico & Base Legal
- **`leads` (`Lead`)**: leads oriundos do Diagnóstico Gratuito, das 7 ferramentas em `/ferramentas` e de indicações.
- **`diagnosticSessions` (`DiagnosticSession`)**: sessões detalhadas do diagnóstico migratório e seus indicadores de viabilidade.
- **`diagnosticRuleVersions` (`DiagnosticRuleVersion`)**: versionamento das regras de enquadramento migratório.
- **`legalSources` (`LegalSource`)**: biblioteca normativa (Ley 21.325, decretos SERMIG, BCN) com histórico de verificação online.
- **`visaCategories` (`VisaCategory`)** e **`visaRequirements` (`VisaRequirement`)**: categorias de residência temporária/definitiva e requisitos documentais associados.

### CRM, Casos, Documentação & Portal do Cliente
- **`clients` (`Client`)** e **`dependents` (`Dependent`)**: cadastro titular e núcleo familiar, incluindo flags `portalLiberado`, `simuladorSermigLiberado` e modalidade contratada (`orientativa` ou `completa`).
- **`cases` (`Case`)**: processos migratórios ativos (etapa do pipeline, protocolo SERMIG, status e datas-chave).
- **`caseDocuments` (`CaseDocument`)**: documentos exigidos e enviados por caso, com controle de emissão, validade (regra de 60 dias) e revisão técnica.
- **`userIdentityDocuments` (`UserIdentityDocument`)**: documentos pessoais de identificação vinculados ao titular autenticado.
- **`tasks` (`Task`)**, **`deadlines` (`Deadline`)** e **`appointments` (`Appointment`)**: tarefas da equipe, prazos legais/SERMIG e reuniões agendadas.
- **`communicationLogs` (`CommunicationLog`)**: histórico unificado de comunicações, chat documental e registros de lembretes enviados.
- **`clientNotifications` (`ClientNotification`)** e **`fcmTokens` (`FcmTokenRecord`)**: notificações in-app e tokens de Web Push FCM.
- **`clientCostSimulations` (`ClientCostSimulation`)**: simulações de custo de vida e mudança salvas pelo cliente no Portal.
- **`clientTestimonials` (`ClientTestimonial`)**: depoimentos enviados por clientes com curadoria antes da publicação.

### Comercial, Contratos & Financeiro
- **`viabilityAssessments` (`ViabilityAssessment`)**: pareceres técnicos formais emitidos pela equipe.
- **`budgets` (`Budget`)**: propostas e orçamentos comerciais vinculados a leads ou clientes.
- **`financialRecords` (`FinancialRecord`)**: receitas, parcelas, honorários e status de pagamento.
- **`caseFinancialSummaries` (`CaseFinancialSummary`)**: resumo financeiro consolidado por caso (**bloqueado para `assistente`**).
- **`messageTemplates` (`MessageTemplate`)**, **`documentTemplates` (`DocumentTemplate`)** e **`generatedDocuments` (`GeneratedDocument`)**: modelos de comunicação, contratos A4 e documentos gerados com status de assinatura.

### Parceiros B2B & Continuidade (Backups)
- **`partnerProposals` (`PartnerProposal`)**: candidaturas submetidas via `/seja-parceiro`.
- **`partners` (`Partner`)**: cadastro completo de parceiros com acordos comerciais e **comissões isoladas** da vitrine pública.
- **`partnersPublic` (`PartnerPublic`)**: projeção sanitizada e segura consumida pela página pública `/parceiros` (sem dados comerciais ou percentuais internos).
- **`backupAutomationPolicies` (`BackupAutomationPolicy`)**, **`clientBackupSnapshots` (`ClientBackupSnapshot`)** e **`clientBackupChunks` (`ClientBackupChunk`)**: política de backups e snapshots fragmentados por cliente.

---

## 2. Matriz de Controle de Acesso (RBAC)

| Capacidade / Coleção | `admin` | `consultor` | `assistente` | `cliente` (liberado) | Visitante Público |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Site público, `/ferramentas`, `/diagnostico`, `partnersPublic` | Leitura/Edição | Leitura | Leitura | Leitura | Leitura / Envio Lead |
| Triagem de Leads, Clientes, Casos, Documentos, Agenda | Total | Total | Operacional | Somente próprio caso | Sem acesso |
| Orçamentos, Contratos A4, Financeiro & `caseFinancialSummaries` | Total | Leitura/Operação | **Bloqueado** | Somente resumo próprio | Sem acesso |
| Parceiros (comissões/acordos internos) & Aprovação B2B | Total | Consulta/Parecer | Sem edição sensível | Sem acesso | Sem acesso |
| `bancarioConfig`, Políticas de Backup, Agendamento SMTP | **Exclusivo** | Bloqueado | Bloqueado | Bloqueado | Bloqueado |
| `auditLogs` / `adminActionLogs` | Leitura (append-only) | Append | Append | Sem acesso | Sem acesso |
| Simulador SERMIG no Portal | Liberação/Gestão | Liberação/Gestão | Consulta | Somente se liberado | Bloqueado |

---

## 3. Garantias de Isolamento do Portal do Cliente

1. **Bloqueio por padrão (Default Deny)**: um visitante que realizou apenas o **Diagnóstico Gratuito** não obtém acesso a documentos, timeline, mensagens nem resumos financeiros.
2. **Auto-vinculação segura via e-mail verificado**: quando a equipe ativa `portalLiberado == true` no cadastro do cliente, o primeiro login Google do cliente com o mesmo e-mail verificado realiza o vínculo automático entre o UID do Firebase Auth e o `clientId` correspondente.
3. **Escopo estrito por tenant (`clientId`)**: todas as leituras de `cases`, `caseDocuments`, `deadlines`, `communicationLogs`, `clientNotifications` e `clientCostSimulations` no Portal filtram e validam o `clientId` do usuário autenticado nas regras do Firestore.
4. **Revogação instantânea**: desativar `portalLiberado` ou arquivar o cliente revoga imediatamente o acesso às coleções do Portal no lado do servidor/Firestore, sem depender de limpeza de cache no navegador.
5. **Proteção de alertas por e-mail**: o endpoint `/api/portal/expiration-alerts/dispatch` ignora qualquer destinatário arbitrário enviado no corpo da requisição e envia exclusivamente para `req.authUser.email` verificado no token Firebase.

---

## 4. Deploy das Regras do Firestore

Sempre que `firestore.rules` for atualizado, publique as regras no projeto Firebase antes de colocar a alteração em produção. Para o checklist completo de verificação de segurança, consulte [`../security_spec.md`](../security_spec.md).
