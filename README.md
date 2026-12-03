# D&M Integra Chile – Relocation & Assessoria

Plataforma completa de assessoria migratória e relocation para brasileiros no Chile, arquitetada para **GitHub Free + Vercel Free (Hobby) + Firebase Spark/Blaze**:

- **Site institucional e Central de 7 Ferramentas Gratuitas (`/ferramentas`)**: organizada em 3 pilares temáticos (*Visto & Segurança Jurídica*, *Cidades & Destino*, *Finanças & Câmbio*) com câmbio CLP/BRL e UF em tempo real e captura de dossiê executivo em PDF em todas as ferramentas.
- **Diagnóstico Gratuito (`/diagnostico`)**: exibe viabilidade inicial, faixa de confiança, rota sugerida e alertas resumidos — mantendo o plano completo, checklist detalhado e estratégia técnica exclusivos para clientes contratados.
- **Duas Modalidades de Consultoria**:
  - **Consultoria Orientativa (`orientativa`)**: o cliente conduz o protocolo no SERMIG com estratégia, checklist na ordem correta de validade, revisão técnica de documentos e trilha orientativa de 6 etapas no Portal.
  - **Consultoria Completa (`completa`)**: a equipe executa e acompanha todo o processo do início ao fim, com linha do tempo integral de 15 etapas no Portal.
- **Portal do Cliente (`/portal`) e Painel da Equipe (`/painel`)**: liberação sincronizada de acesso por papel (`admin`, `consultor`, `assistente`, `cliente`) com simulador de custos de 16 cidades chilenas, gestão de documentos, finanças e rede de parceiros.

---

## Arquitetura do Projeto

```text
src/
├── components/
│   ├── home/        # Seções da Landing Page (barrel export em index.ts)
│   ├── tools/       # 7 ferramentas interativas + modal PDF (barrel export em index.ts)
│   ├── portal/      # Módulos do Portal do Cliente
│   ├── painel/      # Módulos do Painel Administrativo/Equipe
│   └── partners/    # Vitrine e busca de parceiros indicados
├── pages/           # Rotas principais (Home, Ferramentas, Diagnóstico, Portal, Painel, Parceiros, Quem Somos)
├── services/        # Câmbio CLP/BRL & UF em tempo real, Firestore, Auth e uploads
└── utils/           # Catálogo central (toolsCatalog.ts), motores de simulação, regras e testes unitários
```

---

## Deploy Gratuito (GitHub Free + Vercel Free)

O aplicativo roda como SPA estático otimizado no **Vercel Free (Hobby)** sem depender de disco local nem servidor Node pago:

1. **Suba o repositório para o GitHub Free** (público ou privado).
2. **Importe no Vercel Free**:
   - Framework Preset: **Vite**
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - O arquivo `vercel.json` já inclui reescritas catch-all de SPA (`/ferramentas`, `/diagnostico`, `/portal`, `/acompanhar`, `/painel`, `/entrar-equipe`, `/quem-somos`, `/parceiros`) e cabeçalhos de segurança/cache.
3. **Autorize o domínio do Vercel no Firebase Authentication** *(obrigatório para o login com Google funcionar)*:
   - Acesse **Firebase Console → Authentication → Settings → Authorized domains**.
   - Adicione seu domínio do Vercel (ex.: `seu-projeto.vercel.app` e, se houver, seu domínio próprio).
4. **Uploads compatíveis com Vercel Free**:
   - No modo estático do Vercel, fotos e documentos são otimizados automaticamente no navegador (compressão de imagem ou DataURL até o limite seguro) sem depender de disco gravável.

---

## Regras do Firestore & Controle por Papel

As regras em `firestore.rules` controlam o acesso por papel (`admin`, `consultor`, `assistente`, `cliente`):

- **Clientes com Diagnóstico Gratuito** não têm acesso aos documentos, checklist, timeline, mensagens nem financeiro do Portal.
- **Clientes liberados (`portalLiberado == true`)** recebem auto-vinculação segura no login Google (mediante e-mail verificado idêntico ao cadastro liberado pela equipe) e visualizam somente o seu próprio caso conforme a modalidade contratada (`orientativa` ou `completa`).
- **Revogação imediata**: bloquear o portal ou arquivar o cliente revoga o acesso no Firestore imediatamente.

---

## Scripts Locais & Testes

```bash
# Desenvolvimento local (Express + Vite middleware na porta 3000)
npm run dev

# Build de produção (usado pelo Vercel)
npm run build

# Verificação de tipos TypeScript
npm run lint

# Suíte completa de testes unitários
npx --yes tsx --test \
  src/utils/breakthroughToolsEngine.test.ts \
  src/utils/relocationToolsEngine.test.ts \
  src/utils/chileCostOfLiving.test.ts \
  src/utils/clientPortalIntelligence.test.ts \
  src/utils/panelNavigation.test.ts \
  src/utils/portalAccess.test.ts \
  src/utils/diagnosticEngine.test.ts \
  src/utils/caseMetrics.test.ts \
  src/services/exchangeRateService.test.ts
```
