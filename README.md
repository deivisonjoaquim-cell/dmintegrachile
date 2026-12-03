# D&M Integra Chile – Relocation & Assessoria

Plataforma institucional, comercial e operacional para assessoria migratória e relocation de brasileiros no Chile. Combina captação de leads por ferramentas interativas, diagnóstico migratório estruturado, **Portal do Cliente** com acompanhamento em tempo real e **Painel da Consultoria** com gestão completa de leads, processos SERMIG, contratos, finanças, parceiros B2B e materiais institucionais.

Arquitetada para operar tanto em **servidor Node/Express full-stack** (desenvolvimento local, Cloud Run ou VPS) quanto em **deploy gratuito** no modelo **GitHub Free + Vercel Free (Hobby) + Firebase (Auth + Firestore + FCM)**.

---

## Mapa da Documentação

| Documento | Conteúdo Principal | Público-Alvo |
| :--- | :--- | :--- |
| **[Arquitetura Técnica](./docs/ARCHITECTURE.md)** | Stack, árvore de diretórios, roteamento SPA, contextos globais, motor de câmbio CLP/BRL & UF, geração de PDFs, tema claro/escuro e bilíngue PT/ES. | Desenvolvedores & Arquitetos |
| **[API & Camada de Serviços](./docs/API_AND_SERVICES.md)** | Catálogo completo das rotas Express `/api/*`, autenticação Bearer, rate limits, fallback de IA (Gemini/Groq/OpenRouter), SMTP, FCM e `src/services/*`. | Backend & Frontend Engineers |
| **[Banco de Dados & Segurança](./docs/DATABASE_AND_SECURITY.md)** | Coleções Firestore, matriz RBAC (`admin`, `consultor`, `assistente`, `cliente`), isolamento de tenant, revogação imediata, auditoria e backups. | Engenharia & Segurança |
| **[Especificação de Segurança](./security_spec.md)** | Invariantes de segurança, regras Firestore, testes adversariais e garantias contra escalada de privilégios. | Auditoria & Segurança |
| **[Manual Operacional da Consultoria](./docs/OPERATIONS_MANUAL.md)** | Fluxo cadenciado em 6 etapas, modalidades `orientativa` vs `completa`, liberação do Portal e Simulador SERMIG, funil `/ferramentas`, parceiros B2B, rotinas e FAQ. | Equipe, Consultores & Admins |
| **[Deploy, Ambiente & Testes](./docs/DEPLOYMENT_AND_TESTING.md)** | Setup local, variáveis `.env`, deploy no Vercel Free e Firebase, otimização de imagens e suíte de testes unitários (`79` arquivos `.test.ts`). | DevOps & Desenvolvedores |

---

## Principais Módulos da Plataforma

### 1. Experiência Pública & Captação de Leads
- **Landing Page Institucional (`/`)**: apresentação da consultoria, comparativo de modalidades, prévia de perfil, depoimentos e acesso rápido ao diagnóstico e às ferramentas.
- **Central de 7 Ferramentas Gratuitas (`/ferramentas`)**: organizada em 3 pilares (*Visto & Segurança Jurídica*, *Cidades & Destino* e *Finanças & Câmbio*), com cotação **CLP/BRL e UF em tempo real** e geração de dossiê executivo em PDF com captura de lead unificada.
- **Diagnóstico Migratório (`/diagnostico`)**: triagem inicial com indicação de viabilidade, faixa de confiança, rota sugerida e alertas resumidos — mantendo o checklist estratégico, cronograma detalhado e protocolo exclusivos para clientes contratados.
- **Rede de Parceiros (`/parceiros` e `/seja-parceiro`)**: vitrine pública geolocalizada de parceiros aprovados (mapa interativo do Chile) e formulário de candidatura B2B.
- **Conteúdo & Marca (`/quem-somos`, `/videos`, `/logos`)**: história institucional, galeria de guias em vídeo e kit oficial de identidade visual.

### 2. Duas Modalidades de Consultoria
| Modalidade | Código | Escopo Operacional | Trilha no Portal do Cliente |
| :--- | :--- | :--- | :--- |
| **Consultoria Orientativa** | `orientativa` | Cliente conduz o protocolo no SERMIG com estratégia, checklist na ordem correta de validade e revisão técnica da equipe. | Trilha orientativa de **6 etapas** |
| **Consultoria Completa** | `completa` | Equipe D&M Integra executa e acompanha todas as etapas até o estampado, PDI e RUT. | Linha do tempo integral de **15 etapas** |

### 3. Portal do Cliente (`/portal` e `/acompanhar`)
- Acesso protegido via Google (Firebase Auth) com auto-vinculação por e-mail verificado somente quando `portalLiberado == true`.
- Linha do tempo adaptada à modalidade contratada, envio e acompanhamento de documentos com alertas de validade (regra dos 60 dias), chat documental com a equipe, monitoramento automático de prazos por e-mail, **Simulador de Custos (16 cidades chilenas)** com câmbio CLP/BRL ao vivo e **Simulador SERMIG** (quando liberado pelo consultor).

### 4. Painel Administrativo & da Equipe (`/painel` e `/entrar-equipe`)
- Organizado no **Fluxo Operacional Cadenciado (Etapas 1 → 6)**: *Triagem & Leads*, *Comercial & Contratos*, *Clientes & Portal*, *Documentação & Dossiê*, *Processos & SERMIG* e *Prazos & Agenda*, além de *Hoje*, *Funil Kanban*, *Simulador SERMIG* e *Base & Sistema*.
- **Manual de Uso & Apresentações** integrado ao Painel (botão rápido no topo e menu lateral): guia interativo pesquisável com checklist de rotina salvo localmente, FAQ operacional, apostila oficial em PDF e apresentações comerciais editáveis para clientes e parceiros B2B.
- Governança completa: base legal SERMIG/BCN com verificação online, gestão de parceiros e comissões isoladas, automação de lembretes SMTP, backups criptografados/fragmentados por cliente e trilha de auditoria imutável.

---

## Mapa de Rotas

| Rota | Página | Acesso | Descrição |
| :--- | :--- | :--- | :--- |
| `/` | `HomePage` | Público | Landing page institucional |
| `/ferramentas` | `FerramentasPage` | Público | Central de 7 ferramentas interativas (3 pilares) |
| `/diagnostico` | `DiagnosticoPage` | Público | Diagnóstico migratório gratuito |
| `/quem-somos` | `QuemSomosPage` | Público | Apresentação da equipe e metodologia |
| `/videos` | `VideosPage` | Público | Guias explicativos em vídeo |
| `/parceiros` | `ParceirosPage` | Público | Diretório público e mapa de parceiros |
| `/seja-parceiro` | `SejaParceiroPage` | Público | Formulário de candidatura B2B |
| `/logos` (ou `/kit-logos`) | `LogosPage` | Público | Kit oficial de logos e paleta |
| `/acompanhar` | `AuthGatePage` | Público / Cliente | Login do cliente para acesso ao portal |
| `/portal` | `PortalClientePage` | Cliente liberado | Portal do Cliente (6 ou 15 etapas) |
| `/entrar-equipe` | `AuthGatePage` | Equipe | Login corporativo da equipe |
| `/painel` | `PainelPage` | `admin`, `consultor`, `assistente` | Painel Operacional e Administrativo |

---

## Início Rápido (Desenvolvimento Local)

### Pré-requisitos
- **Node.js 20+** e **npm 10+**
- Projeto Firebase configurado (`firebase-applet-config.json` presente na raiz)

### Passos
```bash
# 1. Instalar dependências
npm install

# 2. Copiar variáveis de ambiente de exemplo
cp .env.example .env

# 3. Iniciar servidor full-stack (Express API + Vite middleware na porta 3000)
npm run dev
```

Acesse `http://localhost:3000` no navegador. Para habilitar recursos de IA, e-mail SMTP, Web Push ou Google Maps, consulte o guia de variáveis em [`.env.example`](./.env.example) e [`docs/DEPLOYMENT_AND_TESTING.md`](./docs/DEPLOYMENT_AND_TESTING.md).

---

## Scripts Disponíveis

| Comando | Ação |
| :--- | :--- |
| `npm run dev` | Inicia `server.ts` com `tsx` + Vite Dev Middleware na porta `3000`. |
| `npm run build` | Executa `prebuild` (otimização de imagens + `tsc --noEmit`) e gera bundle de produção em `dist/`. |
| `npm run start` | Inicia o servidor de produção (`node server.ts`). |
| `npm run lint` | Executa verificação estática completa de tipos TypeScript (`tsc --noEmit`). |
| `npm test` | Executa a suíte principal de testes unitários (backend, segurança, motores e serviços). |
| `npm run test:all` | Executa todas as suítes unitárias de `src/` e `server/`. |
| `npm run optimize:images` | Executa `scripts/preprocess-images.ts` para gerar ativos otimizados com `sharp`. |
| `npm run preview` | Pré-visualiza o bundle estático gerado em `dist/`. |
| `npm run clean` | Remove artefatos de build (`dist/` e `server.js`). |

---

## Testes & Qualidade

O repositório possui **79 suítes de testes unitários** (`src/**/*.test.ts`) executadas nativamente com `tsx --test` (Node Test Runner), cobrindo motores de diagnóstico, simulador SERMIG, câmbio CLP/BRL, custos de vida, permissões RBAC, geração de PDFs, navegação do painel e biblioteca do manual operacional.

```bash
# Verificação de tipos
npm run lint

# Executar suíte principal de motores e serviços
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

Para executar todas as 79 suítes e detalhes de deploy (Vercel Free + Firebase Rules), consulte [`docs/DEPLOYMENT_AND_TESTING.md`](./docs/DEPLOYMENT_AND_TESTING.md).
