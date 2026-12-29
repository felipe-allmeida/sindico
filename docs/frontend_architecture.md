# Arquitetura do frontend

Esta é a estrutura de referência para criar e reorganizar páginas, componentes e rotas em `web/src/`. A árvore mostra as pastas de cada camada com alguns exemplos; a lista completa das telas é a dos arquivos `src/pages/<tela>/<Tela>.route.ts`, que `src/app/routing/routes.tsx` junta. As regras de negócio e de acesso ficam na [arquitetura do sistema](arquitetura.md) e nas [instruções do projeto](../AGENTS.md).

## Pacotes para componentes e ícones

- **Componentes.** React e TypeScript definem os componentes em arquivos `.tsx`. O `react-dom` renderiza a aplicação no navegador.
- **Estilos.** O design system usa Material UI (`@mui/material`, com Emotion) para implementar suas peças. A configuração das cores, fontes, tamanhos de texto e cantos fica em `web/src/theme/theme.ts`. Use os nomes do tema nas propriedades de estilo oferecidas pelos componentes, como `sx`, sem `className` nem `style` nas telas.
- **Formulários.** O `react-hook-form` gerencia os campos e o envio. Os esquemas do Zod se conectam ao formulário pelo `zodResolver` de `@hookform/resolvers`.
- **Ícones.** Use os ícones do Material UI (`@mui/icons-material`) por meio de `Icon`, em `components/design-system/icon/`. O componente recebe o nome do ícone pela prop `name` e renderiza o ícone correspondente.

As dependências e suas versões estão em [`web/package.json`](../web/package.json).

## Estrutura de arquivos

```text
web/src/
  main.tsx
  app/
    App.tsx
    ErrorBoundary.tsx
    ErrorBoundary.test.tsx
    features.ts
    features.test.tsx
    routing/
      AppRoutes.tsx
      route.ts
      routes.tsx
      screen.ts
      screen.test.tsx
    session/
      me.tsx
      session.ts
      session.test.ts
  landing/
    LandingPage.tsx
    ArticlePage.tsx
    ArticleListPage.tsx
    ArticleCover.tsx
    LandingLayout.tsx
    Person.tsx
    hero/
      ConversationFlow.tsx
      flowState.ts
      startConversationFlow.ts
      startMist.ts
      startMotion.ts
    product/
      ProductCards.tsx
      FeatureWindow.tsx
      BookingFlow.tsx
      CashFlow.tsx
      scenes.tsx
      drawings.tsx
      features.ts
    sections/
      HeroSection.tsx
      FactsSection.tsx
      ProductSection.tsx
      AudiencesSection.tsx
      ConnectionsSection.tsx
      HowItWorksSection.tsx
      ServicesSection.tsx
      WhatsAppSection.tsx
      ResidentOverviewSection.tsx
      HiringSection.tsx
      FaqSection.tsx
      LandingSection.tsx
    wave/
      Wave.tsx
      shapes.ts
      startWaves.ts
      gl.ts
      styles.ts
    contact.ts
    content.ts
    devFonts.ts
    render.tsx
    landing.test.tsx
  layout/
    AuthLayout.tsx
    CondoPhotos.tsx
    Layout.tsx
    LayoutHeader.tsx
    LayoutNavigation.tsx
    PublicLayout.tsx
    signInPhotos.ts
  pages/
    access/
      AccessPage.tsx
      AccessPage.test.tsx
    design/
      DesignPage.tsx
      foundations/
        Colours.example.tsx
    login/
      LoginPage.tsx
      LoginPage.test.tsx
    not-found/
      NotFoundPage.tsx
    ticket/
      TicketPage.tsx
    tickets/
      TicketsPage.tsx
      TicketsPage.route.ts
      TicketsPage.test.tsx
  components/
    design-system/
      button/
        Button.tsx
        Button.example.tsx
        Button.stories.tsx
        Button.test.tsx
      column/
        Column.tsx
        Column.stories.tsx
        Column.test.tsx
      confirm/
        Confirm.tsx
        Confirm.example.tsx
        Confirm.pt-BR.ts
        Confirm.test.tsx
      error-fallback/
        ErrorFallback.tsx
        ErrorFallback.test.tsx
      icon/
        Icon.tsx
        Icon.test.tsx
      row/
        Row.tsx
        Row.stories.tsx
        Row.test.tsx
      split/
        Split.tsx
    features/
      tickets/
        TicketRow.tsx
        TicketRow.test.tsx
        ResponseBadge.tsx
        ResponseBadge.test.tsx
        NewTicket.tsx
        NewTicket.test.tsx
  api/
    client.ts
    queryClient.ts
    queries/
      index.ts
      shared.ts
      tickets.ts
      units.ts
    types/
      index.ts
      shared.ts
      tickets.ts
      units.ts
  theme/
    SiteTheme.tsx
    theme.ts
  i18n/
    index.ts
    articles.pt-BR.ts
    pt-BR/
      index.ts
      common.ts
      tickets.ts
      lib.ts
  lib/
  test/
```

| Local | Responsabilidade |
| --- | --- |
| `app/` | Composição da aplicação em `/app/`, rotas, sessão, flags do piloto e limite de erros de renderização. |
| `landing/` | Página de apresentação servida em `/`, seu conteúdo e sua renderização estática. |
| `legal/` | Política de Privacidade e Termos de Serviço: os textos em Markdown, em português, e a página que o build grava em `/privacidade` e `/termos`. O painel e o rodapé só importam os endereços, de `legal/paths.ts`. |
| `layout/` | Layout autenticado do painel, moldura do login (`/login` e `/access`) e layout público da página não encontrada. |
| `pages/<page>/` | Uma pasta por página da aplicação, com a composição da tela, parâmetros de rota, filtros na URL, navegação e estados da tela. |
| `components/design-system/<component>/` | Componentes que encapsulam o MUI e componentes compostos de uso geral, como `Confirm` e `DetailHeader`. |
| `components/features/<domain>/` | Componentes específicos de uma funcionalidade, tela ou domínio, como a linha e o formulário de um chamado. |
| `api/` | Cliente HTTP, tipos das requisições e respostas, configuração do TanStack Query e hooks de consulta e mutação. Os hooks ficam em `api/queries/`, um arquivo por módulo da API (`tickets.ts`, `units.ts`, `finance.ts`…); `shared.ts` guarda as chaves do cache e o que mais de um módulo usa, e `index.ts` reexporta tudo, então as telas importam de `api/queries`. Hook novo entra no arquivo do seu módulo; módulo novo ganha um arquivo e uma linha no `index.ts`. Os tipos seguem a mesma divisão em `api/types/`, e o código importa de `api/types`. |
| `theme/` | Tema MUI compartilhado pelo painel, pela página de apresentação e pelo Storybook. |
| `i18n/` | Configuração da localização e catálogo em português, em `i18n/pt-BR/`: um arquivo por tela ou área, descritos em [Catálogo de traduções](#catálogo-de-traduções). |
| `lib/` | Funções e esquemas compartilhados, como formatação de datas e validação de formulários. |
| `test/` | Configuração, recursos compartilhados e verificações que cobrem o frontend inteiro. |

## Aplicação (`app/`)

- `app/App.tsx` monta o provedor do TanStack Query e o `BrowserRouter` com base em `/app/`. `api/queryClient.ts` cria o cliente de consultas e define a política de novas tentativas e de atualização ao voltar à janela. `main.tsx` é a entrada do navegador e monta a aplicação com o tema e o limite de erros.
- `app/routing/` reúne a árvore de rotas em `AppRoutes.tsx`, os tipos de uma rota do painel em `route.ts`, a descoberta das rotas das telas em `routes.tsx` e o carregamento sob demanda em `screen.ts`.
- `app/session/session.ts` guarda a sessão por aba, verifica sua validade e restaura a sessão de administrador ao sair de um condomínio. `app/session/me.tsx` expõe pelo contexto o usuário do condomínio e suas permissões.
- `app/features.ts` define quais funcionalidades do piloto aparecem nas rotas, no menu, nos cartões e nos compromissos exibidos.
- `app/ErrorBoundary.tsx` trata falhas de renderização na raiz da aplicação e no conteúdo do painel. O comportamento de recuperação está descrito em [Limite de erros de renderização](#limite-de-erros-de-renderização).

## Componentes e páginas

- Coloque a implementação (`.tsx`), o teste (`.test.tsx`) e, quando necessária, a story (`.stories.tsx`) na mesma pasta e use o mesmo nome-base. Por exemplo, `components/design-system/button/` contém `Button.tsx`, `Button.stories.tsx` e `Button.test.tsx`. A mesma convenção vale para os componentes de `components/features/<domain>/`.
- Declare o tipo das propriedades junto ao componente, com o nome `<Componente>Props`. Por exemplo, `Card` usa `CardProps` e declara retorno `ReactElement`. Um componente que pode retornar `null` declara `ReactElement | null`.
- Componentes do sistema de design recebem propriedades visuais e de interação. São independentes dos tipos de negócio, das permissões e da API.
- Cada página atendida pelo roteador fica em sua própria pasta em `pages/<page>/`, incluindo login, página não encontrada e a referência de desenvolvimento em `/design`. Cada página carrega os dados necessários à tela e coordena as ações que afetam a navegação. Componentes de negócio recebem dados e ações por propriedades e cuidam de sua interação local. Uma consulta com ciclo de vida próprio, como carregar as opções de um seletor ao abri-lo, pode ficar no componente e usa um hook de `api/`.
- Extraia seções com uma responsabilidade própria, como um componente com seus dados e estados de exibição, para `components/features/<domain>/`. Use a pasta do domínio para as peças que pertencem a ele e a pasta da feature para seções específicas de uma página, como `components/features/home/`. A página organiza as seções no layout e coordena as verificações de `Permission`, as feature flags e as consultas que afetam mais de uma seção.
- Páginas importam componentes e hooks da API. A dependência entre telas passa por peças compartilhadas em `components/features/<domain>/`.
- Textos novos usam o inglês como chave de localização e recebem tradução no arquivo da tela no catálogo, como descrito em [Catálogo de traduções](#catálogo-de-traduções).

## Sistema de design

Páginas, layouts, feature components e a landing page usam os componentes do design system para compor a interface. `Box`, `Stack`, `Typography` e `Link` são as quatro exceções e podem ser importados diretamente do MUI. Importe os demais componentes de interface do MUI exclusivamente dentro de `components/design-system/<component>/`. Os providers e a configuração do tema ficam em `theme/`.

Monte as telas com as peças compartilhadas e os tokens de texto, canto, espaço e largura previstos nas instruções do projeto. Ao reunir componentes em `components/design-system/`, preserve seus nomes e comportamentos, incluindo a confirmação no lugar da ação com `Confirm` e o aviso de sucesso junto ao botão com `Done` e `useDone`. Cada peça compartilhada do sistema de design ganha um exemplo em `/design`, que continua acessível só em desenvolvimento. O exemplo fica na pasta da peça, em `<Peça>.example.tsx`, e exporta duas coisas: `place`, com o grupo da página (`foundations`, `structure`, `actions`, `forms`, `feedback`, `data` ou `calendar`), a ordem dentro do grupo (o menor vem antes) e `wide` quando ocupa a largura toda; e o componente `Example`, que desenha a peça dentro de um `Piece` (de `components/features/design/`) com os nomes das peças e quando usar cada uma. `pages/design/DesignPage.tsx` encontra os exemplos com `import.meta.glob`, então acrescentar um exemplo não muda a página. Os exemplos do que vem do tema ficam em `pages/design/foundations/`. As regras de composição das telas (`test/design.test.ts`) valem também para os arquivos de exemplo. Ao mover os arquivos, mantenha as verificações da página de referência e das regras de composição das telas. [Instruções do projeto](../AGENTS.md)

Para um componente do MUI que exige abstração, reutilize o wrapper existente ou crie um em `components/design-system/` antes de montar a tela. Se o wrapper já existe e precisa de uma opção adicional, exponha a propriedade na API do componente do design system.

## Catálogo de traduções

O catálogo em português fica em `i18n/pt-BR/` e é dividido para que cada tela mexa só no próprio arquivo. `i18n/pt-BR/index.ts` junta os arquivos com `import.meta.glob`; nenhum arquivo novo precisa ser registrado.

| Arquivo | Textos de |
| --- | --- |
| `i18n/pt-BR/<nome>.ts` | `pages/<nome>/`, `components/features/<nome>/` e `src/<nome>/` (por exemplo `tickets.ts`, `lib.ts`, `layout.ts`, `landing.ts`). |
| `components/design-system/<peça>/<Peça>.pt-BR.ts` | A peça e o exemplo dela na tela de referência. |
| `i18n/pt-BR/common.ts` | O que duas ou mais telas ou áreas usam, e os arquivos soltos na raiz de `src/`. |

Cada arquivo exporta `texts`, um objeto com o texto em inglês como chave. As regras, conferidas por `test/catalog.test.ts`:

- Todo texto usado por uma tela está no arquivo dela ou em `common.ts`. Um texto que só o arquivo de outra tela traduz conta como faltando, porque aquela tela pode removê-lo a qualquer momento. Copie a tradução para o seu arquivo ou mova a chave para `common.ts`.
- Nenhum arquivo guarda texto que a sua tela não usa mais; `common.ts` não guarda texto que ninguém usa.
- A mesma chave pode estar em dois arquivos, sempre com a mesma tradução. Traduções diferentes para a mesma chave fazem o teste falhar e listar os arquivos.
- Chave repetida dentro de um arquivo falha no typecheck. As regras de plural (`_one`, `_other`, `_zero`) estão no comentário de `i18n/pt-BR/index.ts`.

## Testes

Coloque os testes de componentes e páginas ao lado dos arquivos que cobrem. Coloque em `src/test/` as verificações que percorrem o frontend inteiro, como a verificação das regras de composição das telas.

Configure o Vitest para descobrir suítes por `src/**/*.test.{ts,tsx}`. A cobertura, a mutação e as verificações de localização devem usar a mesma convenção para excluir as suítes do código da aplicação. Confira a descoberta com `pnpm --dir web exec vitest list --filesOnly`. [Regras de testes do projeto](testes.md)

## Rotas e navegação

Cada tela do painel declara a própria rota ao lado da página, em `pages/<tela>/<Tela>.route.ts`, que exporta `route` (tipo `AppRoute`, de `app/routing/route.ts`): o caminho, a vez da tela (`order`, que é a ordem do menu; o menor vem antes e o empate se resolve pelo caminho), a página, a condição de funcionalidade do piloto quando houver e os dados de menu, incluindo a permissão usada para mostrar o item. `app/routing/routes.tsx` encontra esses arquivos com `import.meta.glob` e os ordena, então tela nova cria o seu arquivo e não mexe em lista nenhuma. `app/routing/AppRoutes.tsx` registra as rotas e aplica as regras de sessão; as telas de fora do painel (entrada, link de acesso, administrador e página não encontrada) continuam declaradas nele. A página entra na rota com `screen(() => import('./NomeDaTela'), 'NomeDaTela')`, de `app/routing/screen.ts`. O código da tela só é baixado quando ela é aberta pela primeira vez, e a moldura mostra "Carregando" enquanto isso. Se uma publicação nova apagou o arquivo de uma tela antiga, a página recarrega uma vez sozinha. `layout/LayoutNavigation.tsx` usa esse registro para montar o menu. Preserve caminhos, acesso por link direto, redirecionamentos, permissões e a ordem do menu ao mover as páginas. A autorização de acesso às operações e aos registros é responsabilidade da API.

Use a URL para guardar o contexto que precisa sobreviver ao recarregamento, ao retorno de uma tela ou ao compartilhamento de um link. Exemplos incluem o filtro de situação dos chamados e o mês de um relatório.

Todo caminho sem rota correspondente deve exibir a página não encontrada (`pages/not-found/NotFoundPage.tsx`), inclusive no acesso direto e com uma sessão ativa. Registre a rota curinga no grupo público de `AppRoutes.tsx`.

## Layouts

### Layouts da aplicação

- `Layout` é o layout autenticado. Ele envolve as páginas protegidas do painel e oferece cabeçalho, navegação e área de conteúdo da rota.
- `AuthLayout` é a moldura dividida do login: o formulário de um lado e, do outro, fotos de prédios residenciais (`layout/CondoPhotos.tsx`) com as dicas do painel. Cada dica nova traz a próxima foto, que entra em parallax; no celular fica uma foto só, e nada se move quando o aparelho pede menos movimento. As fotos são servidas pelo próprio site, em `assets/sign-in/`, em duas larguras; a lista, com a origem e o autor de cada uma no Unsplash, está em `layout/signInPhotos.ts`. O roteador o usa em `/login` e em `/access` (onde a pessoa cria ou troca a senha pelo link recebido no e-mail) por meio de `SignInFrame`, em `app/routing/AppRoutes.tsx`, que monta as dicas com `signInTips` (`components/features/login/tips.ts`) e deixa de fora as de telas desligadas em `features.ts`.
- `PublicLayout` é o layout público do painel. O roteador o usa para a página não encontrada. A página de apresentação tem cabeçalho e rodapé próprios em `landing/LandingLayout.tsx`.

### Componentes de layout

Use o `Stack` do MUI para organizar estruturas internas, como o espaçamento entre os elementos de um `Card`. Para compor o layout da página e distribuir suas seções, use `Page`, `Row`, `Column` ou `Split`.

| Componente | Uso |
| --- | --- |
| `Page` | Organiza verticalmente o conteúdo de uma página. Use `PageHeader` para o título da tela e `DetailHeader` para o detalhe de um item. |
| `Row` | Distribui campos e seções em uma linha de 12 spans que pode quebrar em várias linhas. Use `spacing` para o espaço entre itens e `rowSpacing` ou `columnSpacing` quando os eixos precisarem de valores próprios. |
| `Column` | Define o span de um item de `Row` em cada breakpoint. O padrão é `xs={12}`, ocupando a largura inteira no celular. Por exemplo, três itens com `sm={4}` começam empilhados e ficam lado a lado a partir de 640 px. Use `stretch` quando o conteúdo deve preencher a altura disponível, como em uma linha de componentes `Card`. |
| `Split` | Organiza o conteúdo principal e um `aside` mais estreito a partir de `lg`. A prop `side` escolhe o lado do `aside` e sua posição quando o conteúdo é empilhado no celular. |

Os breakpoints do tema começam em 0 px (`xs`), 640 px (`sm`), 768 px (`md`), 1024 px (`lg`) e 1280 px (`xl`). Uma `Column` mantém o último span definido até o próximo breakpoint com um valor próprio.

Use `Row` com `autoColumns` quando a quantidade de componentes `Card` por linha depender da largura disponível. Defina `minWidth` e mantenha o span padrão das `Column`. O modo `auto-fit`, padrão, distribui o espaço entre os itens visíveis. O modo `auto-fill` mantém espaço para colunas vazias.

Para uma lista que precisa de colunas responsivas, use `Row component="ul"` com `Column component="li"` como filhos diretos. Para listas de itens em sequência, use `List` e `ListItem`.

## Página inicial e painel

A raiz do endereço (`/`) serve a página principal, que apresenta o produto e leva cada público à sua página: `/para-empresas-de-sindico` (Para Síndico: empresas de síndico profissional, para quem o produto é a ferramenta; essa página não oferece nem aponta para a sindicatura), `/para-condominios` (Para Condomínio: o condomínio que contrata a ferramenta para o próprio prédio) e `/sindicatura` (o serviço de síndico profissional da Pampa Devs). As páginas e seus endereços ficam em `landing/pages.ts`, cada uma montada em `landing/LandingPage.tsx` e desenhada por `landing/render.tsx`, fora do roteador da aplicação. O painel responde em `/app/`, base do Vite e do roteador. O caminho interno `/` de `app/routing/routes.tsx` abre a página inicial do painel em `/app/`.

Os artigos são páginas que respondem uma dúvida de quem pesquisa: os endereços estão em `landing/pages.ts`. O texto e as fontes de cada um ficam em `i18n/articles.pt-BR.ts`, e `landing/ArticlePage.tsx` desenha todos: a resposta primeiro, depois as partes e as fontes. `checkedOn` é o dia em que alguém conferiu as fontes, escrito à mão; o build nunca o muda. Uma coluna do rodapé da página principal, de `/para-condominios` e de `/sindicatura` leva aos artigos; `/para-empresas-de-sindico` não, porque eles falam de contratar síndico. `/artigos` (`landing/ArticleListPage.tsx`) reúne todos por assunto e está no menu dessas páginas. Um artigo novo entra em `landing/pages.ts`, em `i18n/articles.pt-BR.ts` (o texto e o assunto na lista), em `landing/ArticleCover.tsx` (o desenho do cartão e do topo) e, com o endereço `/artigos/<nome>`, sem data, já é servido pelo `nginx.conf`.

`LandingPage` define a ordem das seções. Cada seção fica em um componente próprio em `landing/sections/`. As seções com título usam `LandingSection` para compartilhar a largura, o espaçamento e a alternância dos fundos. A abertura é a mesma em todas as páginas: mensagens soltas que viram uma lista de conversas (`landing/hero/`), sobre uma névoa colorida em WebGL. A lista já vem cheia no HTML; sem WebGL fica a névoa parada do CSS, e com movimento reduzido nada se mexe. O botão no canto da abertura pausa a névoa e as mensagens (`startMotion.ts`). Os cartões da página principal e a janela que cada um abre ficam em `landing/product/`, com os textos em `features.ts` (que também vão para o `llms.txt`).

A página de apresentação usa o tema e os componentes do design system. Depois do build do painel, `scripts/build-landing.mjs` renderiza a página e grava cada página com os estilos no HTML: a principal em `dist/index.html` e as outras em `dist/<endereço>.html`, que o nginx serve sem a extensão. Em desenvolvimento, o Vite renderiza a página a cada pedido no endereço dela. O módulo `landing/faq-client.tsx` liga no navegador o que se mexe: a abertura, os cartões do produto, os exemplos de conversa, a volta pelo painel e o FAQ; o resto da página é só HTML. O menu do cabeçalho em telas menores usa HTML nativo. O script `/app/theme.js` fixa o tema antes da renderização e fecha o menu quando a pessoa segue um link, clica ou move o foco para fora, ou pressiona Escape dentro do menu. As páginas de apresentação são sempre claras, seja qual for a escolha salva no painel. Os links de contato usam o WhatsApp do serviço, com a primeira mensagem de cada página, e, ao lado, o endereço de reunião (`salesMeeting`), ambos em `landing/contact.ts`; vazio, o botão some. Em desenvolvimento, `SINDICO_MEETING_URL` preenche o endereço de reunião para ver os botões. Os textos em `landing/content.ts` também alimentam os dados estruturados do serviço e das perguntas frequentes e o `llms.txt`. O script de build grava ainda o `sitemap.xml`, o `robots.txt` e o `404.html`. O título de cada página cabe em uns 60 caracteres e a descrição em uns 155, o que os resultados de busca mostram sem cortar; o resumo mais longo de cada página fica nos dados estruturados e no `llms.txt`. Cada página tem sua imagem de compartilhamento (`public/og-image*.png`, 1200×630); os artigos usam a da página principal. O texto da janela de cada cartão do produto também fica no HTML do cartão, escondido, para buscadores e assistentes de IA que não abrem a janela.

O nginx serve a página em `/`, o painel em `/app/` e as outras páginas no endereço sem barra no fim: `/para-condominios/` e `/para-condominios.html` levam a `/para-condominios`, e `/index.html` leva a `/`. As telas do painel de antes da mudança para `/app` (`/tickets/123`, `/accounts`…) vão para o mesmo caminho debaixo de `/app`, para os links antigos continuarem funcionando. Qualquer outro endereço responde 404 com o `404.html`, que leva às páginas do site.

## Limite de erros de renderização

`app/ErrorBoundary.tsx` recebe de quem o usa a interface de recuperação. O limite na raiz, em `main.tsx`, envolve `App` e oferece o recarregamento quando a falha atinge a estrutura da aplicação. O limite em `layout/Layout.tsx` envolve o `Outlet`, mantém o cabeçalho e a navegação disponíveis e permite tentar renderizar a página de novo. A navegação para outra rota limpa o erro da página anterior. A mensagem e o botão de recuperação são localizados em `components/design-system/error-fallback/ErrorFallback.tsx`. As telas continuam tratando falhas de consulta e mutação com seus estados de erro.

## Tema claro e escuro

As paletas clara e escura ficam em `theme/theme.ts`, como `colorSchemes` do MUI com variáveis CSS. `theme/SiteTheme.tsx` aplica o tema e os estilos básicos. Os componentes usam os nomes da paleta, como `background.paper` e `text.primary`, nas propriedades de estilo.

O seletor do cabeçalho (`ThemePicker`) oferece Sistema, Claro e Escuro pelo `useColorScheme` do MUI. A escolha fica no `localStorage`, na chave `theme`, e o tema efetivo vai para `data-theme` no elemento `<html>`. O script `public/theme.js`, servido na mesma origem, aplica esse atributo antes da primeira renderização, para que a escolha escura não pisque clara.

## Exemplo de referência

### Tickets

1. Declare `/tickets` em `pages/tickets/TicketsPage.route.ts` e `/tickets/:id` em `pages/ticket/TicketPage.route.ts`. A listagem tem entrada no menu com `Permission.TicketsOpen` e o detalhe é acessado pelos links dos chamados.
2. `TicketsPage` lê o filtro de situação da URL, chama `useTickets` e apresenta os estados de carregamento, erro, lista vazia e lista com resultados.
3. `TicketRow` e `ResponseBadge` recebem os dados do chamado por propriedades. A página inicial e a página de detalhe podem importar `ResponseBadge` de `components/features/tickets/`.
4. `NewTicket` cuida dos campos e da validação. `TicketsPage` fornece a função de envio, chama `useOpenTicket` e abre o detalhe depois que a API confirma a criação.

### Homepage

`pages/home/HomePage.tsx` compõe a tela em `/app/`. A página mantém a saudação, a ordem dos componentes `Card` e as grades responsivas. Ela verifica `Permission` e as feature flags, executa as consultas da tela e passa os dados e estados aos componentes. Por exemplo, `useTickets` fornece o mesmo `Ticket[]` para `RecentRequestsCard` e para `recentEvents`, que monta o `BuildingEvent[]` recebido por `RecentEventsCard`.

| Componente em `components/features/home/` | Responsabilidade |
| --- | --- |
| `RequestResponseCard.tsx` | Recebe `TicketSummary` e exibe o percentual de respostas no prazo e as contagens do período. |
| `RecentEventsCard.tsx` | Recebe `BuildingEvent[]` e exibe o texto, a data e o link de cada `BuildingEvent`. |
| `MyUnitsCard.tsx` | Recebe `MyUnit[]` e os estados de `useMyUnits`. Renderiza a lista ou o componente correspondente ao estado da consulta, como `Loading`, `ErrorNote` ou `EmptyState`. |

Os componentes de `components/features/home/` usam as peças do design system, como `Card`, `Ring`, `Loading` e `EmptyState`. Também podem usar componentes do domínio, como `ResponseBadge`, de `components/features/tickets/`. No caso do `ServicePanel`, que já fica em `components/features/service/`, `HomePage` decide quando exibi-lo e `ServicePanel` executa suas próprias consultas.
