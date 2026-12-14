# Arquitetura do frontend

Esta é a estrutura de referência para criar e reorganizar páginas, componentes e rotas em `web/src/`. A árvore mostra a estrutura prevista ao fim da reorganização. As regras de negócio e de acesso ficam na [arquitetura do sistema](arquitetura.md) e nas [instruções do projeto](../AGENTS.md).

## Pacotes para componentes e ícones

- **Componentes.** React e TypeScript definem os componentes em arquivos `.tsx`. O `react-dom` renderiza a aplicação no navegador.
- **Estilos.** O Material UI (`@mui/material`, com Emotion) desenha as peças. O tema, com as cores claras e escuras, as fontes, os tamanhos de texto e os cantos, fica em [`web/src/app/theme.ts`](../web/src/app/theme.ts); as telas usam `sx` com os nomes do tema, sem `className`.
- **Formulários.** O `react-hook-form` gerencia os campos e o envio. Os esquemas do Zod se conectam ao formulário pelo `zodResolver` de `@hookform/resolvers`.
- **Ícones.** O conjunto em [`web/src/components/icons.tsx`](../web/src/components/icons.tsx) usa componentes React que renderizam SVG diretamente, como `HomeIcon` e `BellIcon`.

As dependências e suas versões estão em [`web/package.json`](../web/package.json).

## Estrutura de arquivos

```text
web/src/
  main.tsx
  app/
    App.tsx
    SiteTheme.tsx
    theme.ts
    AppRoutes.tsx
    routes.tsx
    screen.ts
    ErrorBoundary.tsx
    __tests__/
      ErrorBoundary.test.tsx
  landing/
    LandingPage.tsx
    render.tsx
    contact.ts
  layout/
    Layout.tsx
    LayoutHeader.tsx
    LayoutNavigation.tsx
  pages/
    DesignPage.tsx
    tickets/
      TicketsPage.tsx
      TicketPage.tsx
      __tests__/
        tickets.test.tsx
  components/
    base/
      Button.tsx
      Card.tsx
      Field.tsx
    composed/
      Confirm.tsx
      DetailHeader.tsx
      ErrorFallback.tsx
    features/
      tickets/
        TicketRow.tsx
        ResponseBadge.tsx
        NewTicket.tsx
    icons.tsx
  api/
    client.ts
    queries.ts
    types.ts
  i18n/
  lib/
  test/
```

| Local | Responsabilidade |
| --- | --- |
| `app/` | Provedores, tema do MUI, sessão, funcionalidades do piloto, registro de rotas e limite de erros de renderização. |
| `layout/` | Estrutura do painel do condomínio, com cabeçalho, navegação e área de conteúdo da rota. |
| `pages/<domain>/` | Composição da tela, parâmetros de rota, filtros na URL, navegação e estados da tela. |
| `components/base/` | Componentes básicos de interface, como `Button`, `Card` e `Field`. |
| `components/composed/` | Componentes de uso geral que combinam peças de interface, como `Confirm` e `DetailHeader`. |
| `components/features/<domain>/` | Componentes de negócio agrupados por domínio, como a linha e o formulário de um chamado. |
| `api/` | Cliente HTTP, tipos das requisições e respostas, e hooks de consulta e mutação com TanStack Query. |
| `i18n/` | Configuração da localização e catálogo em português. |
| `lib/` | Funções e esquemas compartilhados, como formatação de datas e validação de formulários. |
| `test/` | Configuração e recursos compartilhados pelos testes, como o servidor de testes. |

## Componentes e páginas

- Separe os componentes de `components/ui.tsx` em arquivos com o nome de cada componente. Elementos de uso geral vão para `base/` ou `composed/` conforme a responsabilidade.
- Declare o tipo das propriedades junto ao componente, com o nome `<Componente>Props`. Por exemplo, `Card` usa `CardProps` e declara retorno `ReactElement`. Um componente que pode retornar `null` declara `ReactElement | null`.
- Componentes básicos recebem propriedades visuais e de interação. São independentes dos tipos de negócio, das permissões e da API.
- Cada página carrega os dados necessários à tela e coordena as ações que afetam a navegação. Componentes de negócio recebem dados e ações por propriedades e cuidam de sua interação local. Uma consulta com ciclo de vida próprio, como carregar as opções de um seletor ao abri-lo, pode ficar no componente e usa um hook de `api/`.
- Páginas importam componentes e hooks da API. A dependência entre telas passa por peças compartilhadas em `components/features/<domain>/`.
- Textos novos usam o inglês como chave de localização e recebem tradução no catálogo `i18n/pt-BR.ts`.

## Sistema de design

Monte as telas com as peças compartilhadas e os tokens de texto, canto, espaço e largura previstos nas instruções do projeto. A separação de `ui.tsx` preserva os nomes dos componentes e seus comportamentos, incluindo a confirmação no lugar da ação com `Confirm` e o aviso de sucesso junto ao botão com `Done` e `useDone`. Cada peça compartilhada do sistema de design ganha um exemplo em `/design`, que continua acessível só em desenvolvimento. Ao mover os arquivos, mantenha as verificações da página de referência e das regras de composição das telas. [Instruções do projeto](../AGENTS.md)

## Testes

Coloque as suítes em `__tests__/` perto do código que cobrem. Um teste de um componente usa o nome-base do componente, como `components/base/Button.tsx` e `components/base/__tests__/Button.test.tsx`. Uma suíte que atravessa páginas de um domínio fica no `__tests__/` desse domínio. Uma verificação que percorre o frontend inteiro fica em `src/__tests__/`.

Configure o Vitest para descobrir arquivos TypeScript exclusivamente em `src/**/__tests__/**/*.{ts,tsx}`. A cobertura, a mutação e as verificações de localização devem usar a mesma convenção para excluir as suítes do código da aplicação. Confira a descoberta com `pnpm --dir web exec vitest list --filesOnly`. [Regras de testes do projeto](testes.md)

## Rotas e navegação

`app/routes.tsx` reúne o caminho, a página, a condição de funcionalidade do piloto quando houver e os dados de menu, incluindo a permissão usada para mostrar o item. `app/AppRoutes.tsx` registra as rotas e aplica as regras de sessão. Cada tela entra no registro com `screen(() => import(...), 'NomeDaTela')` (`app/screen.ts`): o código dela só é baixado quando ela é aberta pela primeira vez, e a moldura mostra "Carregando" enquanto isso. Se uma publicação nova apagou o arquivo de uma tela antiga, a página recarrega uma vez sozinha. `layout/LayoutNavigation.tsx` usa esse registro para montar o menu. Preserve caminhos, acesso por link direto, redirecionamentos, permissões e a ordem do menu ao mover as páginas. A autorização de acesso às operações e aos registros é responsabilidade da API.

Use a URL para guardar o contexto que precisa sobreviver ao recarregamento, ao retorno de uma tela ou ao compartilhamento de um link. Exemplos incluem o filtro de situação dos chamados e o mês de um relatório.


## Página inicial e painel

A raiz do endereço (`/`) é a página de apresentação do serviço; o painel responde em `/app` (`base` do Vite e `basename` do roteador). A página de apresentação fica em `landing/` e é escrita com MUI, o tema e as peças do painel, mas não roda no navegador: `scripts/build-landing.mjs` a desenha uma vez depois do build do painel e grava `dist/index.html` com os estilos dentro e nenhum script além de `/app/theme.js`. Assim ela pesa poucos kB e o texto aparece para quem busca. Em desenvolvimento, o Vite a desenha a cada pedido em `/`. Ela não usa nada que dependa do navegador (estado, efeitos, cliques): link é `href`. O número de WhatsApp do serviço fica em `landing/contact.ts`. Os textos ficam em `landing/content.ts` e servem também para o que buscadores e assistentes de IA leem: os dados estruturados (schema.org, com o serviço e as perguntas frequentes) dentro da página, o `llms.txt`, o `sitemap.xml` e o `robots.txt`, todos gravados pelo mesmo script.

O nginx serve a página em `/`, o painel em `/app/` e manda qualquer outro endereço para o mesmo caminho debaixo de `/app`, para os links antigos (`/tickets/123`) continuarem funcionando.
## Limite de erros de renderização

`app/ErrorBoundary.tsx` recebe de quem o usa a interface de recuperação. O limite na raiz, em `main.tsx`, envolve `App` e oferece o recarregamento quando a falha atinge a estrutura da aplicação. O limite em `layout/Layout.tsx` envolve o `Outlet`, mantém o cabeçalho e a navegação disponíveis e permite tentar renderizar a página de novo. A navegação para outra rota limpa o erro da página anterior. A mensagem e o botão de recuperação são localizados em `components/composed/ErrorFallback.tsx`. As telas continuam tratando falhas de consulta e mutação com seus estados de erro.

## Tema claro e escuro

As paletas clara e escura ficam em `app/theme.ts`, como `colorSchemes` do MUI com variáveis CSS. As telas usam os nomes da paleta no `sx`, como `background.paper` e `text.primary`.

O seletor do cabeçalho (`ThemePicker`) oferece Sistema, Claro e Escuro pelo `useColorScheme` do MUI. A escolha fica no `localStorage`, na chave `theme`, e o tema efetivo vai para `data-theme` no elemento `<html>`. O script `public/theme.js`, servido na mesma origem, aplica esse atributo antes da primeira renderização, para que a escolha escura não pisque clara.

## Exemplo de referência

1. Registre `/tickets` para `TicketsPage` e `/tickets/:id` para `TicketPage`. A listagem tem entrada no menu com `Permission.TicketsOpen` e o detalhe é acessado pelos links dos chamados.
2. `TicketsPage` lê o filtro de situação da URL, chama `useTickets` e apresenta os estados de carregamento, erro, lista vazia e lista com resultados.
3. `TicketRow` e `ResponseBadge` recebem os dados do chamado por propriedades. A página inicial e a página de detalhe podem importar `ResponseBadge` de `components/features/tickets/`.
4. `NewTicket` cuida dos campos e da validação. `TicketsPage` fornece a função de envio, chama `useOpenTicket` e abre o detalhe depois que a API confirma a criação.
