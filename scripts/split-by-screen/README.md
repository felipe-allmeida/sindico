# Dividir por tela as listas centrais

Estes scripts tiraram do caminho os arquivos que toda tela nova editava, e que por isso davam conflito entre PRs. Cada um lê o arquivo antigo de um commit (por padrão `origin/main`) e escreve a estrutura nova na pasta de trabalho, sem mudar comportamento nem texto visível.

| Script | Lê (no commit) | Escreve |
| --- | --- | --- |
| `types.mjs` | `web/src/api/types.ts` e `queries.ts` | `web/src/api/types/<módulo>.ts` e o `index.ts` |
| `queries.mjs` | `web/src/api/queries.ts` | `web/src/api/queries/<módulo>.ts` e o `index.ts` |
| `routes.mjs` | `web/src/app/routing/routes.tsx` | `web/src/pages/<tela>/<Tela>.route.ts` |
| `design.mjs` | `web/src/pages/design/DesignPage.tsx` | `<peça>/<Peça>.example.tsx` e `pages/design/foundations/` |
| `catalog.mjs` | `web/src/i18n/pt-BR.ts` | `web/src/i18n/pt-BR/<área>.ts` e `<peça>/<Peça>.pt-BR.ts` |
| `probes.mjs` | `tests/Sindico.IntegrationTests/TenantIsolation/Probes.cs` | `TenantIsolation/Probes/<Área>Probes.cs` |
| `errors.mjs` | `src/Modules/Sindico.Building/BuildingErrors.cs` e o `.resx` | `<Área>Errors.cs`, `Resources/<Área>Errors.pt-BR.resx` e quem usa cada erro |

`all.mjs` roda todos, nessa ordem. O catálogo vem depois das rotas e dos exemplos porque cada texto vai para o arquivo da área que o usa.

## Refazer a divisão depois que a main mudou os arquivos antigos

Enquanto a divisão não entra na main, outros PRs continuam editando os arquivos antigos. Para refazê-la por cima da main nova, no ramo da divisão:

```bash
git fetch origin
git merge origin/main        # os arquivos antigos conflitam: "apagado por nós, modificado por eles"
node scripts/split-by-screen/all.mjs origin/main
```

Depois, resolva os conflitos assim:

- Arquivos antigos que voltaram (`pt-BR.ts`, `queries.ts`, `types.ts`, `Probes.cs` na forma antiga): os scripts já os apagaram ou vão apagar; confirme com `git rm`.
- `routes.tsx`, `DesignPage.tsx`, `Probes.cs`, `Core.cs` e `BuildingErrors.cs`: fique com a versão deste ramo (`git checkout --ours`), porque os scripts já levaram para os arquivos novos o que a main acrescentou. O `Core.cs` não tem script: cada linha `services.Add…` que a main acrescentou vai para a classe `IServiceRegistration` do módulo de quem é registrado (`Infrastructure/<Área>Services.cs`).
- Rode `pnpm --dir web typecheck`, `pnpm --dir web test`, `dotnet build -warnaserror` e `dotnet test`.

Um script para com uma mensagem quando encontra algo que não sabe onde pôr (um endereço da API de um módulo novo, uma área nova das sondas, dois exemplos com o mesmo nome de arquivo): a mensagem diz qual tabela do script completar.

## Trazer para a estrutura nova um ramo que ainda editava os arquivos antigos

Depois que a divisão entra na main, um ramo aberto que mexeu num arquivo antigo conflita ao trazer a main ("modificado por nós, apagado por eles").

- **Traduções:** `node scripts/split-by-screen/catalog.mjs HEAD` põe no arquivo da tela (ou em `common.ts`) só os textos do seu `pt-BR.ts` que ainda não estão no catálogo novo; depois `git rm web/src/i18n/pt-BR.ts`.
- **Hooks e tipos:** mova o que o ramo acrescentou para o arquivo do módulo em `web/src/api/queries/` e `web/src/api/types/`, e `git rm` nos antigos. Não rode `queries.mjs` nem `types.mjs` no ramo: eles reescrevem os arquivos novos a partir do antigo e apagariam o que outras telas já puseram lá.
- **Rotas, exemplos, sondas, erros e serviços:** fique com a versão da main dos arquivos centrais e leve o que o ramo acrescentou para o arquivo da tela (`<Tela>.route.ts`, `<Peça>.example.tsx`, `<Área>Probes.cs`, `<Área>Errors.cs` com o `.resx`, `<Área>Services.cs`).

Quando nenhum ramo aberto editar mais os arquivos antigos, esta pasta pode ser apagada.
