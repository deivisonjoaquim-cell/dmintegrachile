# Deploy, Variáveis de Ambiente & Testes

Este guia cobre a configuração local, o catálogo de variáveis de ambiente, o deploy em produção (**Vercel Free** ou **Node/Express**) e a execução da suíte de testes e validação.

---

## 1. Setup Local

### Requisitos
- **Node.js 20+**
- **npm 10+**
- Arquivo `firebase-applet-config.json` configurado na raiz do projeto

### Instalação e Execução
```bash
npm install
cp .env.example .env
npm run dev
```
O comando `npm run dev` executa `tsx server.ts`, iniciando o Express na porta **`3000`** com o Vite Dev Middleware integrado (SPA + rotas `/api/*` na mesma origem).

---

## 2. Matriz de Variáveis de Ambiente

Todas as variáveis suportadas estão declaradas em [`.env.example`](../.env.example). Nunca versione chaves reais no repositório.

| Grupo | Variáveis | Obrigatório? | Observação |
| :--- | :--- | :---: | :--- |
| **Aplicação & Admin** | `APP_URL`, `ADMIN_EMAILS` | Recomendado | `ADMIN_EMAILS` aceita e-mails separados por vírgula provisionados como `admin` no primeiro login Google. |
| **IA Primária (Gemini)** | `GEMINI_API_KEY`, `GEMINI_MODEL_PRIMARY`, `GEMINI_MODEL_FALLBACK`, `GEMINI_TIMEOUT_MS`, `GEMINI_MAX_ATTEMPTS` | Opcional* | Usado para pareceres, análise documental, diagnóstico assistido e verificação normativa com grounding. |
| **IA Fallback (Nuvem Gratuita)** | `GROQ_API_KEY`, `GROQ_MODEL`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | Opcional | Acionado automaticamente se `GEMINI_API_KEY` não estiver definida ou atingir limite/timeout. |
| **Web Push (FCM)** | `VITE_FIREBASE_VAPID_KEY` | Opcional | Chave pública VAPID obtida em *Firebase Console → Cloud Messaging*. |
| **E-mail SMTP (Nodemailer)** | `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `SMTP_REPLY_TO`, `EXPIRATION_ALERT_DAYS`, `EXPIRATION_EMAIL_COOLDOWN_DAYS` | Opcional | Habilita lembretes automáticos de vencimento de documentos/vistos (padrão: 30 dias antes, cooldown de 7 dias). |
| **Mapas (Google Maps)** | `VITE_GOOGLE_MAPS_API_KEY` | Opcional | Habilita a visualização avançada no mapa de parceiros do Chile (com fallback em Leaflet). |

*\*Sem chaves de IA configuradas, toda a operação determinística (diagnóstico por regras, 7 ferramentas, simuladores, Portal, Painel, PDFs e câmbio ao vivo) continua operando normalmente.*

---

## 3. Deploy Gratuito (GitHub Free + Vercel Free + Firebase)

O repositório já vem pré-configurado com `vercel.json` para rodar como SPA otimizado no plano **Vercel Hobby (Gratuito)**:

1. **Repositório GitHub**: faça push do projeto para um repositório GitHub (público ou privado).
2. **Importação na Vercel**:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Variáveis de Ambiente**: cadastre na Vercel as variáveis `VITE_*` desejadas (como `VITE_FIREBASE_VAPID_KEY` e `VITE_GOOGLE_MAPS_API_KEY`).
3. **Domínios Autorizados no Firebase Authentication *(obrigatório)***:
   - Acesse **Firebase Console → Authentication → Settings → Authorized domains**.
   - Adicione o domínio publicado na Vercel (ex.: `seu-projeto.vercel.app`) e eventual domínio customizado. Sem isso, o login com Google é bloqueado pelo Firebase.
4. **Regras do Firestore**:
   - Garanta que o conteúdo atualizado de `firestore.rules` esteja implantado no projeto Firebase antes de liberar acesso a clientes.
5. **Comportamento no Vercel Free**:
   - `vercel.json` aplica reescrita SPA catch-all (`/(.*)` → `/index.html`, preservando `/api/`, `/assets/` e `/src/`), cache imutável de 1 ano em `/assets/*`, `no-cache` em `/index.html` e `/firebase-messaging-sw.js`, além de headers `X-Content-Type-Options: nosniff` e `Referrer-Policy: strict-origin-when-cross-origin`.
   - Uploads no modo estático usam compressão client-side em `src/services/storageService.ts` sem exigir disco local.

---

## 4. Deploy Full-Stack Node.js (Express + API + Agendador SMTP)

Para habilitar todas as rotas `/api/*` (IA server-side, verificação HTTP SERMIG/BCN, SMTP agendado e uploads locais) em Cloud Run, Railway, Render ou VPS:

```bash
# 1. Instalar dependências e compilar bundle (inclui otimização de imagens e checagem TS)
npm ci
npm run build

# 2. Iniciar servidor Express de produção na porta 3000
npm run start
```

Configure no provedor todas as variáveis do arquivo `.env.example` necessárias para IA, SMTP e `ADMIN_EMAILS`.

---

## 5. Pré-processamento de Imagens

Antes de cada `npm run build`, o script `prebuild` executa automaticamente:

```bash
npm run optimize:images   # executa tsx scripts/preprocess-images.ts (Sharp)
```

Esse processo garante que imagens institucionais e ativos pesados sejam otimizados antes da empacotagem do Vite.

---

## 6. Verificação de Build, Lint e Testes Unitários

O projeto possui **79 arquivos de testes unitários** distribuídos em `src/utils/*.test.ts`, `src/services/*.test.ts`, `src/hooks/*.test.ts` e `src/components/pdf/*.test.ts`.

### Checagem Rápida (Lint + Build)
```bash
npm run lint
npm run build
```

### Executar Suítes Principais
```bash
npx --yes tsx --test \
  src/utils/adminDocsLibrary.test.ts \
  src/utils/breakthroughToolsEngine.test.ts \
  src/utils/relocationToolsEngine.test.ts \
  src/utils/chileCostOfLiving.test.ts \
  src/utils/clientPortalIntelligence.test.ts \
  src/utils/panelNavigation.test.ts \
  src/utils/portalAccess.test.ts \
  src/utils/diagnosticEngine.test.ts \
  src/utils/sermigSimulator.test.ts \
  src/utils/caseMetrics.test.ts \
  src/services/exchangeRateService.test.ts \
  src/services/adminSecurityService.test.ts
```

### Executar Todas as 79 Suítes Unitárias
```bash
npx --yes tsx --test $(find src -name '*.test.ts' | sort)
```

---

## 7. Solução de Problemas Comuns

| Sintoma | Causa Provável | Correção |
| :--- | :--- | :--- |
| Erro `auth/unauthorized-domain` no login Google | Domínio de deploy não autorizado no Firebase Auth | Adicionar o domínio em *Firebase Console → Authentication → Settings → Authorized domains*. |
| Cliente liberado não vê dados no `/portal` | E-mail no cadastro difere do e-mail Google ou `portalLiberado` está `false` | Conferir e-mail exato na Etapa 3 (*Clientes & Portal*) e ativar `portalLiberado`. |
| Cotação CLP/BRL não atualiza imediatamente | Cache HTTP/local ativo (180s) | Clicar em atualizar cotação (chama `/api/exchange-rate/clp-brl?refresh=1`). |
| Alertas de vencimento por e-mail não disparam | Variáveis `SMTP_*` ausentes ou servidor rodando em modo estático puro | Configurar `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` e validar via `POST /api/emails/verify-smtp`. |
