# Arquitetura Técnica — D&M Integra Chile

Este documento descreve a organização técnica, a pilha de tecnologias, o fluxo de dados e os padrões arquiteturais do projeto.

---

## 1. Visão Geral da Stack

| Camada | Tecnologias | Finalidade |
| :--- | :--- | :--- |
| **Frontend SPA** | React 19, TypeScript 5.8, Vite 8 | Interface reativa com code-splitting por rota e recuperação automática de chunks (`lazyWithRetry`). |
| **Estilização & UX** | Tailwind CSS v4 (`@tailwindcss/vite`), Motion, Lucide React | Design system institucional claro/escuro (`ThemeContext`), tipografia editorial e micro-animações. |
| **Backend & Proxy API** | Express 4 (`server.ts`), Multer, Nodemailer | Rotas `/api/*` para IA, câmbio, verificação SERMIG, uploads, notificações push e lembretes SMTP. |
| **Dados & Auth** | Firebase 13 (Authentication, Firestore, Cloud Messaging) | Autenticação Google, banco NoSQL reativo com isolamento RBAC em `firestore.rules` e Web Push. |
| **Motor de IA** | `@google/genai` (Gemini) + fallback Groq / OpenRouter | Pareceres técnicos, diagnóstico assistido, análise documental e verificação normativa com grounding. |
| **Documentos PDF** | `jsPDF` + `@react-pdf/renderer` | Dossiês das ferramentas, diagnóstico consolidado, contratos A4, apostila operacional e apresentações comerciais. |
| **Visualização & Mapas** | Recharts, Leaflet, `@vis.gl/react-google-maps` | Gráficos financeiros/funil, mapa geográfico de 16 cidades chilenas e mapa de parceiros indicados. |
| **Mídia & Ativos** | Sharp (`scripts/preprocess-images.ts`) | Pré-processamento de imagens estáticas antes do build de produção. |

---

## 2. Estrutura de Diretórios

```text
/
├── server.ts                    # Servidor Express (API + Vite Dev Middleware / produção estática)
├── vercel.json                  # Rewrites catch-all de SPA e headers de cache/segurança (Vercel Free)
├── firestore.rules              # Regras de segurança e isolamento RBAC no Firestore
├── firebase-blueprint.json      # Schema canônico das coleções e entidades do Firestore
├── firebase-applet-config.json  # Configuração pública do projeto Firebase
├── security_spec.md             # Especificação de segurança e invariantes adversariais
├── scripts/
│   └── preprocess-images.ts     # Otimização de imagens executada no prebuild
├── docs/                        # Documentação modular (este diretório)
├── public/                      # Ativos estáticos públicos e Service Worker FCM (firebase-messaging-sw.js)
└── src/
    ├── App.tsx                  # Roteador SPA customizado, ErrorBoundary e árvore de Context Providers
    ├── main.tsx                 # Ponto de entrada React
    ├── index.css                # Tailwind v4 (@import "tailwindcss") e tokens CSS de marca/tema
    ├── contexts/                # AppContext, ThemeContext, LanguageContext
    ├── hooks/                   # Hooks Firestore reativos e utilitários de interface
    ├── pages/                   # 11 páginas correspondentes às rotas públicas e autenticadas
    ├── services/                # 17 módulos de integração (Firestore, câmbio, SMTP, SERMIG, backups, FCM)
    ├── types/                   # Tipagem de domínio (src/types/domain.ts)
    ├── utils/                   # Motores de cálculo, catálogo de ferramentas, geradores PDF e testes unitários
    └── components/
        ├── home/                # Seções da Landing Page (barrel export em index.ts)
        ├── tools/               # 7 ferramentas gratuitas + modal PDF unificado (barrel export em index.ts)
        ├── portal/              # Módulos do Portal do Cliente (timeline, simuladores, docs, alertas)
        ├── painel/              # Módulos do Painel da Consultoria (CRM, financeiro, manual, governança)
        ├── partners/            # Vitrine pública, busca e mapa geolocalizado de parceiros
        ├── pdf/                 # Templates de relatórios e documentos em PDF
        └── ui/                  # Primitivos reutilizáveis do Design System
```

---

## 3. Modos de Execução (Dual-Runtime)

O projeto foi desenhado para operar em dois ambientes sem alterações de código:

1. **Modo Servidor Full-Stack (`npm run dev` / `npm run start`)**:
   - `server.ts` inicia o Express na porta `3000`.
   - Em desenvolvimento, monta `vite.middlewares` diretamente no Express para servir o SPA e as rotas `/api/*` na mesma origem.
   - Em produção Node (ex.: Cloud Run), serve `dist/` estaticamente com fallback SPA e mantém o agendador interno `EmailReminderScheduler` (intervalo de 60s).
2. **Modo Estático / Serverless (`Vercel Free`)**:
   - `vercel.json` direciona todas as rotas de navegação (`/ferramentas`, `/diagnostico`, `/portal`, `/painel`, etc.) para `/index.html` com headers de cache imutável em `/assets/*` e `no-cache` em `/index.html` e `/firebase-messaging-sw.js`.
   - O frontend conversa diretamente com Firebase Auth/Firestore e usa fallbacks client-side resilientes para câmbio (APIs públicas com cache local) e uploads otimizados no navegador quando não há disco gravável.

---

## 4. Roteamento, Lazy Loading e Recuperação de Chunks

- O roteador em `src/App.tsx` utiliza a History API nativa (`pushState`, `popstate`, `hashchange`) e normaliza caminhos com suporte a query strings (`?secao=`, `?ferramenta=`) ignorando âncoras internas (`#...`) para evitar falsos 404.
- `HomePage` carrega de forma síncrona para maximizar o First Contentful Paint; as demais 10 páginas usam `lazyWithRetry` (`src/utils/dynamicImportRecovery.ts`) combinadas com `routeLoaders` (`src/utils/routePrefetch.ts`), protegendo o usuário contra erros de chunk antigo após novos deploys.
- Os títulos de documento (`document.title`) são atualizados automaticamente por rota via `ROUTE_TITLES`.

---

## 5. Provedores de Contexto Global

A árvore raiz em `src/App.tsx` envolve a aplicação na seguinte ordem:

1. **`ErrorBoundary`** + `installGlobalErrorHandlers()` + `GlobalErrorToast`: captura erros de renderização e promessas não tratadas, exibindo feedback não intrusivo sem quebrar a tela.
2. **`ThemeProvider` (`src/contexts/ThemeContext.tsx`)**: gerencia o modo claro/escuro com sincronização da classe `.dark` no `<html>` e suporte completo a superfícies `#0B1826` / `#0D1E31` / `#11263D` e bordas `#1C324B` tanto na área pública quanto no Painel e Portal do Cliente.
3. **`LanguageProvider` (`src/contexts/LanguageContext.tsx`)**: alternância PT-BR / ES aplicada nas páginas públicas e na Central de Ferramentas.
4. **`AppProvider` (`src/contexts/AppContext.tsx`)**: centraliza autenticação Firebase, perfil do usuário (`role`, `clientId`), coleções Firestore escopadas por permissão, configurações institucionais (`EmpresaConfig` com cores/tipografia dinâmicas) e ações de mutação.

---

## 6. Central de 7 Ferramentas & Catálogo Unificado

O arquivo `src/utils/toolsCatalog.ts` atua como fonte única de verdade (Single Source of Truth) para as ferramentas públicas em `/ferramentas`, agrupadas em 3 pilares simétricos:

| Pilar | Nº | ID | Ferramenta |
| :--- | :---: | :--- | :--- |
| **01 · Visto & Segurança Jurídica** | 01 | `radar_risco` | Radar Anti-Rejeição SERMIG |
| **01 · Visto & Segurança Jurídica** | 02 | `embarque` | Planejador de Embarque |
| **01 · Visto & Segurança Jurídica** | 03 | `checklist` | Checklist & Taxas Oficiais |
| **02 · Cidades & Destino** | 04 | `mapa_chile` | Mapa do Chile (16 Cidades) |
| **02 · Cidades & Destino** | 05 | `cidades` | Descobridor de Cidade Ideal |
| **03 · Finanças & Câmbio** | 06 | `capital_total` | Capital Total de Mudança |
| **03 · Finanças & Câmbio** | 07 | `renda` | Poder de Compra R$ ↔ CLP |

Todas as 7 ferramentas compartilham o mesmo modal de captura de lead e geração de dossiê executivo em PDF, gravando leads qualificados diretamente no CRM.

---

## 7. Serviço de Câmbio CLP/BRL e UF em Tempo Real

- **Backend (`GET /api/exchange-rate/clp-brl` e `GET /api/chile-economic-indicators`)**: consulta fontes públicas confiáveis para taxa **CLP/BRL**, **USD/CLP** e **UF (Unidad de Fomento)** com cache em memória e header `Cache-Control` (suporta `?refresh=1`).
- **Frontend (`src/services/exchangeRateService.ts` e `src/services/chileIndicatorsService.ts`)**: consulta o endpoint da API e, em deploys puramente estáticos ou falhas temporárias, recorre automaticamente a APIs públicas confiáveis no cliente + cache em `localStorage` com timestamp de atualização, garantindo que o Simulador de Custos (16 cidades) e as ferramentas financeiras exibam valores sempre atualizados.

---

## 8. Motores de PDF

O projeto utiliza duas estratégias complementares para geração de documentos no navegador:

- **`jsPDF`** (leve, instantâneo, sem dependência de servidor): usado para o **Dossiê das Ferramentas**, **Manual de Uso Oficial do Painel** (`manual-uso-painel-dm-integra-chile.pdf`), **Apresentações Comerciais (Clientes e Parceiros B2B)** em `src/utils/adminDocsPdf.ts`, contratos A4 e relatórios gerenciais.
- **`@react-pdf/renderer`**: usado para documentos estruturados do Portal do Cliente (`src/components/pdf/`), preservando tipografia vetorial e paginação controlada.
