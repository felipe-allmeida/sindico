# Política de Privacidade e Termos de Serviço — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publicar `/privacidade` e `/termos` como páginas estáticas do site, escritas em markdown em português, com links no rodapé, na tela de entrada e em Minha conta.

**Architecture:** Os textos ficam em `web/src/legal/*.md`, importados com `?raw`. Uma função pura converte o markdown em HTML com `marked`, dá `id` estável a cada título e recusa HTML solto. `render.tsx` ganha `renderLegal`, que monta a página com `LandingLayout`, sem JavaScript da página. O build grava `dist/privacidade.html` e `dist/termos.html`, e o nginx serve as duas como as outras landings.

**Tech Stack:** React 19 + MUI (SSR com Emotion), Vite `?raw`, `marked` (devDependency, só no build), Vitest, nginx.

**Spec:** `docs/superpowers/specs/2026-12-22-privacidade-termos-design.md`

## Global Constraints

- Endereços: `/privacidade` e `/termos`. A seção de exclusão tem `id="exclusao"`.
- Empresa: `PAMPA DEVS - CONSULTORIA E DESENVOLVIMENTO DE TI LTDA ("Pampa Devs")`, CNPJ `61.102.377/0001-46`. Encarregado: Felipe de Almeida. Contato: `privacidade@pampadevs.com`. O e-mail pessoal do Felipe nunca aparece.
- Os textos jurídicos em `web/src/legal/*.md` são português. Todo o resto (código, títulos de página, rótulos de link, testes) segue o AGENTS.md: inglês no código e português em `web/src/i18n/pt-BR.ts`. Os testes `catalog.test.ts` e `english-source.test.ts` continuam passando.
- Os dois arquivos começam com a linha `Última atualização: 22 de dezembro de 2026.`
- As páginas jurídicas não carregam o Clarity nem o módulo do FAQ. O único script é `/app/theme.js`, que vem de `sharedHead`.
- `marked` entra como devDependency, com versão exata no `package.json` e no `pnpm-lock.yaml`.
- Prazos que a página promete: 90 dias depois do fim do contrato, 15 dias para responder ao titular, foro de Porto Alegre/RS, 18 anos para ter conta.

## Review Focus

1. Markdown com HTML solto, como um `<script>` ou um `<div>` colado da versão do advogado, tem que derrubar o build e não ir para a página. Teste na Task 1.
2. Dois títulos com o mesmo texto ganham `id`s diferentes (`-2`, `-3`). Assim um link para uma seção não pula para a errada. Teste na Task 1.
3. Título com acento, como "Seção" ou "Exclusão", vira `id` sem acento (`secao`). Teste na Task 1.
4. `/privacidade/` e `/privacidade.html` levam com 301 para `/privacidade`, igual às landings. Teste na Task 3, com conferência no Docker na Task 5.
5. A página jurídica não tem script inline, então a política de segurança de conteúdo (CSP) não bloqueia nada e não precisa de hash novo. Teste na Task 3.

---

### Task 1: Converter o markdown jurídico em HTML

**Files:**
- Modify: `web/package.json`, `web/pnpm-lock.yaml` (`pnpm add -D -E marked`)
- Create: `web/src/legal/markdown.ts`
- Test: `web/src/legal/markdown.test.ts`

**Interfaces:**
- Produces:
  - `type LegalHeading = { id: string; text: string; level: 2 | 3 }`
  - `type LegalDocument = { title: string; updated: string; html: string; headings: LegalHeading[] }`
  - `function parseLegal(source: string): LegalDocument`

**Regras de `parseLegal`:**
- O `#` da primeira linha é o `title` e não entra no `html`.
- A linha que começa com `Última atualização` é o `updated` e também não entra no `html`.
- Cada `##` e `###` recebe um `id`. Um sufixo ` {#algum-id}` no fim do título fixa o `id` e é removido do texto. Sem sufixo, o `id` é o texto em minúsculas, sem acento (NFD sem marcas combinantes), com tudo que não é letra ou número trocado por `-`. Um `id` repetido ganha `-2`, `-3`, e assim por diante.
- Qualquer token `html` do marked faz `parseLegal` lançar `Error('Legal text has raw HTML: …')`.
- Os links do markdown saem como `<a href>` comuns.

- [ ] **Step 1: Write the failing tests** em `markdown.test.ts`:
  - `'takes the title and the date of the last update out of the body'`: `parseLegal('# Política\n\nÚltima atualização: 22 de dezembro de 2026.\n\n## Quem somos\n\nTexto.')` devolve `title` igual a `'Política'` e `updated` igual a `'Última atualização: 22 de dezembro de 2026.'`. O `html` não contém `Política</h1>` nem `Última`.
  - `'gives each heading a stable id without accents'`: `## Seção de exclusão` resulta em `id: 'secao-de-exclusao'`, e o `html` contém `<h2 id="secao-de-exclusao">Seção de exclusão</h2>`.
  - `'uses the id written after the heading'`: `## Como excluir seus dados {#exclusao}` resulta em `{ id: 'exclusao', text: 'Como excluir seus dados', level: 2 }`, e o `html` não contém `{#`.
  - `'numbers headings that repeat'`: dois `### Prazo` resultam nos ids `prazo` e `prazo-2`.
  - `'refuses raw HTML'`: `expect(() => parseLegal('# T\n\n<script>alert(1)</script>')).toThrow(/raw HTML/)`, e o mesmo para `'# T\n\nTexto <b>forte</b>.'`.
  - `'keeps links and lists'`: `[e-mail](mailto:privacidade@pampadevs.com)` resulta em `<a href="mailto:privacidade@pampadevs.com">`, e `- item` resulta em `<li>item</li>`.

- [ ] **Step 2: Run** `corepack pnpm exec vitest run src/legal/markdown.test.ts`. Expected: FAIL, porque o módulo ainda não existe.
- [ ] **Step 3: Install and implement.** Rodar `corepack pnpm add -D -E marked` e escrever `parseLegal` em `src/legal/markdown.ts` com `marked.lexer` e `marked.parser`, usando um renderer de `heading` que aplica os ids. Sem caracteres acentuados no código-fonte, por causa do `english-source.test.ts`: a linha de data é reconhecida pelo regex `/^\u00daltima atualiza\u00e7\u00e3o/`.
- [ ] **Step 4: Run** o mesmo comando. Expected: PASS. Rodar também `corepack pnpm exec vitest run src/test`. Expected: PASS.
- [ ] **Step 5: Commit** com a mensagem `Turn the legal texts from markdown into HTML with stable section ids`.

### Task 2: Escrever a Política e os Termos

**Files:**
- Create: `web/src/legal/privacidade.md`, `web/src/legal/termos.md`
- Create: `web/src/legal/legal.ts`
- Test: `web/src/legal/legal.test.ts`

**Interfaces:**
- Consumes: `parseLegal` (Task 1)
- Produces:
  - `type LegalPageId = 'privacy' | 'terms'`
  - `const legalPaths: Record<LegalPageId, string> = { privacy: '/privacidade', terms: '/termos' }`
  - `const legalPages: LegalPageId[]`
  - `function legalDocument(page: LegalPageId): LegalDocument`: lê os `.md` com `import … from './privacidade.md?raw'` e passa por `parseLegal`.

**Conteúdo:** as seções 1 a 12 da Política e 1 a 14 dos Termos, como estão em "Política de Privacidade — conteúdo" e "Termos de Serviço — conteúdo" no spec, na mesma ordem. Cada seção é um `##`, e a seção 9 da Política é `## Como excluir seus dados {#exclusao}`. A linguagem é direta, em segunda pessoa ("você"), com frases curtas. A tabela de papéis do spec vira texto ou tabela markdown. Os fornecedores são citados pelo nome. A Política traz um link para `/termos`, e os Termos trazem um link para `/privacidade`.

- [ ] **Step 1: Write the failing tests** em `legal.test.ts`:
  - `'opens with the title and the date of the last update'`: para cada página, `title` não vazio e `updated` igual a `'Última atualização: 22 de dezembro de 2026.'`.
  - `'names who answers for the data and how to reach them'`: o `html` da `privacy` contém `PAMPA DEVS - CONSULTORIA E DESENVOLVIMENTO DE TI LTDA`, `61.102.377/0001-46`, `Felipe de Almeida` e `privacidade@pampadevs.com`, e não contém `gmail.com`.
  - `'tells who receives the data and where it is kept'`: o `html` da `privacy` contém `Microsoft Azure`, `Estados Unidos`, `Meta`, `Anthropic`, `Google` e `Microsoft Clarity`.
  - `'has the section the Meta review links to'`: os `headings` da `privacy` incluem `id: 'exclusao'`.
  - `'states the deadlines it promises'`: a `privacy` contém `90 dias` e `15 dias`. Os `terms` contêm `193`, `190`, `Porto Alegre` e `18 anos`.
  - `'links each document to the other'`: a `privacy` contém `href="/termos"`, e os `terms` contêm `href="/privacidade"`.

- [ ] **Step 2: Run** `corepack pnpm exec vitest run src/legal`. Expected: FAIL.
- [ ] **Step 3: Write** `legal.ts` e os dois `.md`.
- [ ] **Step 4: Run** `corepack pnpm exec vitest run src/legal src/test`. Expected: PASS.
- [ ] **Step 5: Commit** com a mensagem `Write the privacy policy and the terms of service`.

### Task 3: Publicar as páginas no build e no nginx

**Files:**
- Create: `web/src/legal/LegalPage.tsx`
- Modify: `web/src/landing/render.tsx`, `web/scripts/build-landing.mjs`, `web/nginx.conf:96-109`, `web/src/i18n/pt-BR.ts`
- Test: `web/src/legal/LegalPage.test.tsx`, `web/src/landing/landing.test.tsx`, `web/src/test/old-address.test.ts` (o mesmo arquivo de teste que lê o `nginx.conf`)

**Interfaces:**
- Consumes: `legalDocument`, `legalPaths`, `legalPages`, `LegalPageId` (Task 2) e `LandingLayout` com as props de hoje.
- Produces:
  - `function LegalPage({ page, contact }: { page: LegalPageId; contact: SalesContact }): ReactElement`
  - `function legalAddress(page: LegalPageId): string` em `render.tsx`, no formato `https://gestaointeligente.pampadevs.com/privacidade`
  - `function renderLegal(assets: LandingFonts, page: LegalPageId, contact?: SalesContact): string` em `render.tsx`

**A página:**
- Usa `LandingLayout` com os links de páginas da 404 (`Main page`, `For managers`, `For condominiums`, `Professional management service`), com `closing` igual ao da 404 e com `note` igual ao `useProductNote`.
- No `main`: um `h1` com o `title`, a linha `updated` em `text.secondary`, um índice (`nav` com `aria-label` `t('Contents')`) com um link `#id` para cada `##`, e o `html` dentro de um `Box` com `dangerouslySetInnerHTML`. Largura de leitura de cerca de 72 caracteres, com estilos para `h2`, `h3`, `p`, `ul`, `table` e `a`, tirados do tema.
- No `head`: `<title>` no formato `title | fullName`, `meta description` (`t('How Pampa Devs treats personal data in Gestao Inteligente.')` e `t('The rules for using Gestao Inteligente.')`), `canonical`, `og:url`, `og:title` e `sharedHead(assets)`. Sem Clarity, sem JSON-LD e sem o módulo do FAQ.

- [ ] **Step 1: Write the failing tests:**
  - Em `LegalPage.test.tsx`, `'writes a whole page for each legal text'`: para cada `page`, `renderLegal(fonts, page)` contém `<link rel="canonical" href="https://gestaointeligente.pampadevs.com/privacidade" />` (ou `/termos`), um `<h1` com o título do documento, a linha de atualização e, na `privacy`, `id="exclusao"`.
  - `'runs no inline script'`: `[...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>/g)]` tem tamanho 0, e o HTML não contém `clarity.ms`.
  - `'lists every heading in the contents'`: cada `heading` de nível 2 aparece como `href="#<id>"`.
  - Em `landing.test.tsx`, no teste do sitemap, a lista esperada ganha `https://gestaointeligente.pampadevs.com/privacidade` e `…/termos` no fim.
  - Em `old-address.test.ts` (que lê o `nginx.conf`), `'serves the legal pages like the landing pages'`: as duas regex de `location` contêm `privacidade|termos`.
- [ ] **Step 2: Run** `corepack pnpm exec vitest run src/legal src/landing src/test`. Expected: FAIL.
- [ ] **Step 3: Implement** `LegalPage`, `legalAddress` e `renderLegal`. No `renderSitemap`, acrescentar os `legalPages`. No `build-landing.mjs`, gravar `dist${legalPaths[page]}.html` para cada página jurídica. No `nginx.conf`, acrescentar `|privacidade|termos` nas duas regex das landings. As traduções novas vão para o `pt-BR.ts`.
- [ ] **Step 4: Run** o mesmo comando. Expected: PASS.
- [ ] **Step 5: Commit** com a mensagem `Publish the privacy policy and the terms of service at /privacidade and /termos`.

### Task 4: Links no rodapé, na entrada e em Minha conta

**Files:**
- Modify: `web/src/landing/LandingLayout.tsx` (linha final do rodapé), `web/src/pages/login/LoginPage.tsx`, `web/src/pages/account/AccountPage.tsx`, `web/src/i18n/pt-BR.ts`
- Test: `web/src/landing/landing.test.tsx`, `web/src/pages/login/LoginPage.test.tsx`, `web/src/pages/account/AccountPage.test.tsx`

**Interfaces:**
- Consumes: `legalPaths` (Task 2).

**Onde entra cada link:**
- **Rodapé:** na linha final do `LandingLayout`, ao lado da `note`, um `nav` com `aria-label` `t('Legal')` e dois links: `t('Privacy policy')` para `/privacidade` e `t('Terms of service')` para `/termos`. Como todas as landings, a 404 e as páginas jurídicas usam esse layout, todas ganham os links.
- **Entrada:** abaixo de "No access yet?…", um `Typography variant="caption"` com `<Trans i18nKey="By signing in, you agree to the <terms>Terms of service</terms> and the <privacy>Privacy policy</privacy>." />`. As tags viram `<a href>` comuns, porque as páginas ficam fora do painel e precisam de navegação completa.
- **Minha conta:** um `Card` `t('Privacy and terms')` na segunda coluna, depois de "My buildings", com uma `Line` para cada documento (o link no `title`) e a nota `t('Requests about your data: {{email}}', { email: 'privacidade@pampadevs.com' })`.

- [ ] **Step 1: Write the failing tests:**
  - Em `landing.test.tsx`, `'links the legal pages in the footer of every page'`: `renderLanding` de cada página e `renderNotFound` contêm `href="/privacidade"` e `href="/termos"`.
  - Em `LoginPage.test.tsx`, `'says that signing in accepts the terms'`: `screen.getByRole('link', { name: 'Termos de Serviço' })` tem `href` `/termos`, e `screen.getByRole('link', { name: 'Política de Privacidade' })` tem `href` `/privacidade`.
  - Em `AccountPage.test.tsx`, `'shows the privacy policy, the terms and where to ask about data'`: os mesmos dois links, mais o texto `privacidade@pampadevs.com`.
- [ ] **Step 2: Run** `corepack pnpm exec vitest run src/landing src/pages/login src/pages/account src/test`. Expected: FAIL.
- [ ] **Step 3: Implement** os três links e as traduções (`Privacy policy` = `Política de Privacidade`, `Terms of service` = `Termos de Serviço`, `Legal` = `Documentos legais`, `Privacy and terms` = `Privacidade e termos`, `Contents` = `Nesta página`).
- [ ] **Step 4: Run** o mesmo comando. Expected: PASS.
- [ ] **Step 5: Commit** com a mensagem `Link the privacy policy and the terms from the footer, the sign-in and My account`.

### Task 5: Registrar a exceção e conferir tudo

**Files:**
- Modify: `AGENTS.md` (o item "Tudo no código é em inglês"), `docs/frontend_architecture.md` (a parte sobre as landings, se houver)

- [ ] **Step 1:** No AGENTS.md, acrescentar ao item da língua: "Exceção: os textos jurídicos em `web/src/legal/*.md` (Política de Privacidade e Termos de Serviço) são documentos em português e não passam pela tradução; títulos, rótulos e links em volta deles passam."
- [ ] **Step 2: Run** `corepack pnpm test`. Expected: todos os arquivos passam.
- [ ] **Step 3: Run** `corepack pnpm coverage`. Expected: os limites de cobertura passam.
- [ ] **Step 4: Run** `node scripts/mutation-changed.mjs origin/main` e depois `corepack pnpm mutation --mutate "<ranges>"`. Expected: as faixas alteradas sem mutante sobrevivente, ou cada sobrevivente explicado.
- [ ] **Step 5: Run** `corepack pnpm audit --audit-level high`. Expected: nenhum achado alto.
- [ ] **Step 6:** Rodar `docker build -t sindico-web-legal web` e subir a imagem.
  - Expected: `/privacidade` e `/termos` respondem 200.
  - Expected: `/privacidade/` e `/termos.html` respondem 301 para o endereço sem barra.
  - Expected: o `/sitemap.xml` lista as duas páginas.
- [ ] **Step 7:** Abrir as duas páginas no navegador embutido, a partir do container local, em largura de desktop e de celular.
  - Expected: o índice e a âncora `#exclusao` funcionam, e o console não mostra erro.
- [ ] **Step 8: Commit** com a mensagem `Note the legal texts as the one place Portuguese is written outside the catalog`.
