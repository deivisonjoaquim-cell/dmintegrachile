# API Backend & Camada de Serviços

Este documento cataloga todos os endpoints HTTP expostos por `server.ts` e os módulos da camada de serviços em `src/services/`.

---

## 1. Convenções da API (`/api/*`)

- **Autenticação**: endpoints protegidos exigem o header `Authorization: Bearer <FIREBASE_ID_TOKEN>`, validado no servidor pelo middleware `requireAuth`.
- **Autorização (RBAC)**: o middleware `requireRole([...])` verifica o papel efetivo do usuário no Firestore (`admin`, `consultor`, `assistente`, `cliente`) antes de executar a rota.
- **Limites de Payload**: requisições JSON acima de `12 MB` retornam `413 Payload Too Large` em formato JSON limpo.
- **Rotas Inexistentes**: qualquer rota `/api/*` não mapeada retorna `404` com `{ "error": "Rota de API não encontrada." }` (nunca HTML).
- **Streaming de Progresso IA**: endpoints de IA aceitam o header `x-ai-progress: 1` para enviar eventos incrementais de andamento.

---

## 2. Catálogo de Endpoints (`server.ts`)

### Saúde, Indicadores Econômicos & Autenticação

| Método | Rota | Acesso | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Público | Verificação de disponibilidade do servidor Express. |
| `GET` | `/api/chile-economic-indicators` | Público | Retorna UF, USD/CLP, CLP/BRL e metadados de fonte (cache 180s; aceita `?refresh=1`). |
| `GET` | `/api/exchange-rate/clp-brl` | Público | Retorna a taxa em tempo real do par `CLP/BRL` e indicadores auxiliares. |
| `POST` | `/api/auth/check-admin` | Autenticado | Verifica se o e-mail verificado do token pertence a `ADMIN_EMAILS`. |

### Motor de Inteligência Artificial (`/api/ai/*`)

O motor de IA opera com resiliência multi-provedor: utiliza **Gemini** (`GEMINI_MODEL_PRIMARY` → `GEMINI_MODEL_FALLBACK`) e, caso indisponível ou sem chave configurada, faz fallback automático para **Groq** ou **OpenRouter**.

| Método | Rota | Acesso | Proteção | Descrição |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/ai/health` | `admin`, `consultor`, `assistente` | `requireRole` | Status dos provedores configurados (Gemini, Groq, OpenRouter). |
| `POST` | `/api/ai/diagnostico` | Público ou Autenticado | `optionalAuth` + `publicDiagnosticoRateLimit` | Interpretação inteligente de perfil migratório no Diagnóstico Gratuito. |
| `POST` | `/api/ai/parceiros-sinergia` | Público | `publicSynergyRateLimit` (máx. 64 KB) | Calcula sinergia entre o perfil do visitante e a rede de parceiros aprovados. |
| `POST` | `/api/ai/faq` | Público | `publicFaqRateLimit` | Respostas contextualizadas sobre imigração e relocation no Chile. |
| `POST` | `/api/ai/parecer` | `admin`, `consultor` | `aiRateLimit` | Gera parecer técnico confrontado com a base legal (`legalSources`). |
| `POST` | `/api/ai/analisar-documento` | `admin`, `consultor`, `assistente` | `aiRateLimit` | Análise multimodal sugestiva de documento enviado pelo cliente ou equipe. |
| `POST` | `/api/ai/custos` | `admin`, `consultor` | `aiRateLimit` | Estimativa estruturada de taxas SERMIG, CNJ, apostilamento e tradução. |
| `POST` | `/api/ai/proposta` | `admin`, `consultor` | `aiRateLimit` | Parecer sobre candidatura/proposta de parceiro B2B confrontada com normas. |
| `POST` | `/api/ai/norma` | `admin`, `consultor` | `aiRateLimit` | Compara e resume atualizações normativas (texto e/ou anexo). |
| `POST` | `/api/ai/norma-verificar` | `admin`, `consultor` | `aiRateLimit` | Consulta online SERMIG/BCN via Google Search Grounding para validar vigência. |

### Verificação Normativa SERMIG / BCN

| Método | Rota | Acesso | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/legal/sermig-check/health` | Público | Indica saúde do verificador e modo de execução (`node-server` ou `vercel-serverless`). |
| `POST` | `/api/legal/sermig-check` | `admin`, `consultor` | Realiza verificação HTTP em lote de URLs oficiais SERMIG / BCN / Gov.cl. |

### Notificações Web Push (FCM) & E-mail Automático (SMTP)

| Método | Rota | Acesso | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/notifications/health` | `admin`, `consultor`, `assistente` | Status de configuração do VAPID/FCM para Web Push. |
| `POST` | `/api/notifications/process-update` | `admin`, `consultor`, `assistente` | Dispara notificação push de atualização de etapa/status SERMIG para o cliente. |
| `GET` | `/api/emails/health` | `admin`, `consultor`, `assistente` | Status da configuração SMTP, variáveis ausentes e estado do `EmailReminderScheduler`. |
| `POST` | `/api/emails/schedule` | `admin` | Sincroniza a política de agendamento automático de lembretes de vencimento. |
| `POST` | `/api/emails/verify-smtp` | `admin`, `consultor` | Testa conectividade com o servidor SMTP configurado. |
| `POST` | `/api/emails/test` | `admin`, `consultor` | Envia e-mail de teste com o template de alerta de vencimento. |
| `POST` | `/api/emails/expiration-reminders` | `admin`, `consultor`, `assistente` | Executa prévia (`previewOnly`) ou envio em lote de lembretes de documentos a vencer. |
| `GET` | `/api/portal/expiration-alerts/status` | Autenticado (Cliente) | Retorna se o SMTP está ativo e o e-mail verificado do próprio cliente. |
| `POST` | `/api/portal/expiration-alerts/dispatch` | Autenticado (Cliente) | Dispara alerta de prazo **exclusivamente para o e-mail verificado do token** (`15 req/hora`, cooldown de 12h para modo `auto`). |

### Uploads, Mídia & Vídeos

| Método | Rota | Acesso | Descrição |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/upload` | Autenticado | Upload validado de documentos/imagens para o servidor local (fallback client-side no Vercel). |
| `GET` | `/api/media` | `admin`, `consultor`, `assistente` | Lista ativos de mídia armazenados na biblioteca do servidor. |
| `DELETE` | `/api/media/:filename` | `admin` | Remove ativo da biblioteca institucional de mídia. |
| `DELETE` | `/api/uploads/:filename` | `admin`, `consultor` | Remove arquivo enviado na pasta de uploads. |
| `POST` | `/api/testimonials/upload-video` | Público (`testimonialVideoRateLimit`) | Upload controlado de vídeo de depoimento de cliente. |
| `POST` | `/api/explainer-videos/upload` | `admin`, `consultor` | Upload autenticado de vídeos explicativos institucionais. |
| `DELETE` | `/api/explainer-videos/:filename` | `admin`, `consultor` | Exclui vídeo explicativo validado do servidor. |

---

## 3. Camada de Serviços do Frontend (`src/services/`)

| Arquivo | Responsabilidade |
| :--- | :--- |
| `firestoreService.ts` | Operações CRUD tipadas, batch writes, assinatura de coleções e auto-vinculação segura do cliente no Firestore. |
| `exchangeRateService.ts` | Busca, cache e normalização da taxa **CLP/BRL** em tempo real (API própria + fallback público). |
| `chileIndicatorsService.ts` | Consumo e cache de indicadores econômicos chilenos (UF, USD/CLP, CLP/BRL). |
| `costSimulationService.ts` | Persistência e carregamento das simulações de custo do cliente (`clientCostSimulations`). |
| `chatService.ts` | Mensagens e histórico de atendimento documental entre cliente e consultoria. |
| `clientBackupService.ts` | Exportação, fragmentação (`ClientBackupChunk`), snapshot e restauração de backups por cliente. |
| `emailReminderClient.ts` | Cliente HTTP autenticado para os endpoints `/api/emails/*` e `/api/portal/expiration-alerts/*`. |
| `emailReminderPolicyService.ts` | Persistência e leitura da política de agendamento de lembretes de validade. |
| `notificationService.ts` | Registro de tokens FCM Web Push (`fcmTokens`), alertas internos e disparo de updates de processo. |
| `identityDocumentService.ts` | Gestão segura de documentos de identidade vinculados ao usuário (`userIdentityDocuments`). |
| `storageService.ts` | Abstração de upload híbrido: usa `/api/upload` em servidor Node e compressão/DataURL otimizado no Vercel Free. |
| `sermigLegalClient.ts` | Cliente HTTP para `/api/legal/sermig-check`, integrando a verificação ao vivo no painel de Base Legal. |
| `adminSecurityService.ts` | Regras de governança administrativa, validação de papéis e registro em `adminActionLogs`. |
| `errorService.ts` | Captura global de erros de runtime/promessas e despacho de notificações amigáveis ao `GlobalErrorToast`. |
