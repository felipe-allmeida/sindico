# Sindico (nome provisório)

Sistema de gestão de condomínio para o síndico, o conselho e os moradores. É a ferramenta de um serviço de sindicatura: cada tela existe para cumprir e medir um compromisso do contrato (resposta no prazo, contas abertas, presença registrada).
Estado: as seis etapas do primeiro corte estão prontas (base, chamados, contas, prédio, compromissos, áreas e reservas). O que falta está em `docs/roadmap.md`.

## Regras que não se quebram

1. **Toda tabela pertence a um condomínio.** Entidade nova implementa `ITenantOwned`. Exceções ficam na lista `GlobalEntities` do teste de arquitetura, com justificativa.
2. **O filtro do condomínio não se desliga.** `IgnoreQueryFilters()` só existe onde ainda não há prédio escolhido: no início da sessão (`SessionStart`, usado pelo código por e-mail, pelo Google e na troca de condomínio, e que só lê os vínculos da própria pessoa), no início de uma conversa (`PhoneDirectory`, que acha a pessoa pelo celular), nas contagens do administrador (prédios, unidades e o gasto da IA) e na busca das tarefas em segundo plano que venceram (`JobRunner`, que lê só o condomínio de cada tarefa). A única exceção com prédio escolhido é `SharedAccounts` (Identity), que responde só sim ou não a "esta pessoa também está em outro condomínio?": o e-mail é a chave da conta em todos os prédios da pessoa, então o síndico de um prédio não troca o e-mail de quem também entra em outro. Nenhum prédio, nome ou id sai dali.
3. **O morador não vê dados pessoais dos vizinhos.** Nome e e-mail só saem por `/members`, que pede `members:read`. O corte é no servidor, pela permissão.
4. **O sistema nunca movimenta dinheiro.** Ele mostra extrato, despesa e comprovante; pagamento e boleto ficam no banco e na administradora.
5. **Prazo e medição não se editam à mão.** O que prova um compromisso (hora da resposta, data da publicação) é gravado pelo sistema, com o relógio do servidor.
6. **Só o síndico dá os papéis de equipe e de síndico.** Regra em `RolePermissions.CanGrant`.
7. **Nenhum segredo no repositório.** Chaves vêm de variável de ambiente ou cofre.

## Como o código é organizado

- `src/Sindico.Api`: liga tudo. Sobe como API, como Worker (`--worker`, que faz as tarefas em segundo plano: ver "Tarefas em segundo plano" em `docs/arquitetura.md`) ou só migra o banco (`--migrate`).
- `src/Sindico.Common`: o que todo módulo usa (endpoint, erro, permissão, condomínio, auditoria).
- `src/Sindico.Persistence`: `AppDbContext`, filtro e guarda do condomínio, migrações.
- `web/`: site (React, Vite, Material UI), feito para funcionar no celular do morador. Uma pasta por tela em `src/pages/<tela>/`, rotas e menu em `src/app/routing/routes.tsx`, moldura do painel e moldura pública em `src/layout/`, páginas de apresentação em `src/landing/` (a principal em `/` e as de cada público em `/para-empresas-de-sindico`, `/para-condominios` e `/sindicatura`, listadas em `src/landing/pages.ts`; o painel responde em `/app`), chamadas à API em `src/api`. A organização das pastas está em `docs/frontend_architecture.md`.
- `src/Modules/Sindico.<Módulo>`: `Domain/` (regras), `Endpoints/<Grupo>/<CasoDeUso>.cs` (um arquivo por caso de uso, direto na pasta do grupo; sem pasta própria para uma classe só), `Infrastructure/`.
- Tela do site se monta com as peças do sistema de design, uma pasta por peça em `web/src/components/design-system/<peça>/` (o componente, o teste e, quando há, a story): `Page` e `PageHeader` (ou `DetailHeader` na tela de um item), `Card`, `Split` para duas colunas, `List dividers` e `ListItem`, `EmptyState`, `StatusTag` para situação, `Field` com `Input` e `Textarea`, `Select` (que traz o próprio rótulo), `Checkbox`, `RadioGroup`, `Button` (com `to` vira link para outra tela) e `Icon` (ícones do Material UI pelo nome). O resto da tela é MUI (`Box`, `Stack`, `Typography`, `Link`) com `sx`; tela não tem `className` nem `style`. O tema fica em `web/src/theme/theme.ts`: cores pelo nome da paleta (`text.secondary`, `divider`, `primary.main`, `success.soft`…), nunca em hex; tamanho de texto pela variante com nome (`caption`, `body2`, `body1`, `title`, `heading`, `headline`, `display`, `hero`), nunca `fontSize`; canto pelo que arredonda (`borderRadius` 0.75 etiqueta, 1 campo, 1.5 caixa, 2 cartão, 999 redondo); espaço nos passos do MUI (0.5, 1, 1.5, 2, 2.5 e 4 fazem quase tudo). Tela de formulário ou de um item tem largura máxima de 820px. Não há sombra: superfície se separa com linha. O que não se desfaz (remover, encerrar, sortear) pede confirmação com `Confirm`, no lugar do próprio botão, e nunca em janela por cima da tela. O que deu certo se diz com `Done` ao lado do botão apertado, com `useDone` para sumir sozinho. Falta uma peça? Ela nasce em `components/design-system/`, não dentro da tela, e ganha seu exemplo e seu uso na tela de referência (`/design` com o site rodando em desenvolvimento, `web/src/pages/design/DesignPage.tsx`), que não fica no menu e não vai no site publicado: a rota e o código só existem com `import.meta.env.DEV`; um teste falha se uma peça usada pelas telas ficar de fora dela. `web/src/test/design.test.ts` falha se uma tela fizer à mão o que um componente já faz. Toda mudança no site é revisada contra estas regras: é o item 16 da skill `sindico-review` (`.claude/skills/sindico-review/SKILL.md`), que cobre também o que o teste não enxerga.
- Um caso de uso = uma classe `IEndpoint` = um arquivo. Sem mediador, sem repositório.
- Um módulo não referencia outro. Liga-se pelo id; quando precisa perguntar algo a outro módulo, usa uma interface declarada em `Sindico.Common` (exemplo: `IMemberDirectory`).
- Tudo no código é em inglês: comentários, nomes de testes, logs, mensagens de exceção e também as mensagens que chegam às pessoas. O português vem da localização: arquivos `Resources/<Classe>.pt-BR.resx` na API e `web/src/i18n/pt-BR.ts` no site, com o texto em inglês como chave. Testes falham se faltar ou sobrar tradução.
- Vocabulário: `Condo` = condomínio, `Membership` = vínculo de uma pessoa com um condomínio (guarda o papel dela ali, `Role`), `Unit` = unidade, `Occupancy` = vínculo de uma pessoa com uma unidade, `Manager` = síndico, `Counselor` = conselheiro, `Staff` = equipe do síndico, `Resident` = morador, `Ticket` = chamado, `BusinessClock` = relógio de horas úteis, `LedgerEntry` = lançamento (entrada ou saída), `Procurement` = contratação, `Quote` = orçamento de um fornecedor para uma contratação (a proposta de preço, não a previsão orçamentária), `StoredFile` = arquivo enviado (comprovante ou orçamento), `Obligation` = obrigação do prédio com vencimento, `ObligationCompletion` = registro de uma vez em que a obrigação foi feita, `ObligationCatalog` = lista das obrigações legais e técnicas que um prédio pode ter, `CatalogItem` = um item dessa lista, `BuildingProfile` = o que o prédio tem (elevador, gás, gerador, piscina, funcionários próprios), que decide quais itens do catálogo valem para ele, `ObligationReminder` = aviso de vencimento de uma obrigação, mandado por e-mail, `Part` = parte do prédio (um dos condomínios que dividem o mesmo prédio), `Account` = conta de um lançamento (uma parte ou a geral), `Admin` = administrador do serviço (acima de todos os prédios, definido na configuração), `Notice` = aviso, `Document` = documento do prédio, `Visit` = visita do síndico ao prédio, `VisitSummary` = como a visita semanal foi cumprida em um mês, `Survey` = pesquisa de satisfação, `SurveyAnswer` = resposta de uma pessoa, `Poll` = enquete (pergunta da equipe ao prédio, diferente da pesquisa), `PollVote` = voto de uma unidade ou pessoa, `PollRoll` = quem pode votar numa enquete, `Commitments` = tela que junta os números dos compromissos, `ChatSession` = em que passo está a conversa com um celular, `Replies` = textos que a conversa manda, `RequestDesk` = abre e lista chamados para canais fora do site, `NoticeBoard` = lê os avisos para canais fora do site, `ChatMessage` = uma mensagem do histórico da conversa, `CommonArea` = área comum, `BookingRules` = como uma área é reservada, `Reservation` = reserva de uma área por uma pessoa, `DrawDate` = data de sorteio de uma área, `BuildingInfo` = informação do prédio que os moradores perguntam, `Roster` = lista de unidades e pessoas que entra por arquivo, `RosterLine` = uma linha dessa lista (uma unidade e, quando há, uma pessoa ligada a ela), `Operator` = operador de temporada (um jeito de a pessoa se ligar à unidade, em `ResidentKind`), `ModelCall` = uma chamada ao modelo de IA feita para um prédio, com os tokens e o custo, `ModelTask` = para que foi a chamada, `QueuedJob` = tarefa em segundo plano gravada na fila, `IJob` = um tipo de tarefa da fila, `IFileOwner` = módulo que diz quais arquivos da guarda são seus, `FileSweep` = limpeza diária da guarda de arquivos.
- Nome de categoria, papel ou situação vindo de fora é lido por `EnumName.TryParse`, que aceita só o nome exato. `Enum.TryParse` aceita número em texto ("3") e não é usado.
- Comentários de documentação (`/// <summary>`) dizem o que a coisa é ou faz, nunca o que alguém deve fazer. Regras e ressalvas vão em `<remarks>`.
- Hora sempre por `TimeProvider`. Avisos do compilador são erros.

## Comandos

```
dotnet build
dotnet test --filter "Category!=Integration"     # sem Docker
dotnet test                                      # com Docker ligado
scripts/api-coverage.sh                          # testes com cobertura mínima (precisa de Docker)
dotnet stryker                                   # testes de mutação (nota mínima 70)
dotnet ef migrations add <Nome> -p src/Sindico.Persistence -s src/Sindico.Api
docker compose up -d                             # SQL Server local na porta 1434
dotnet run --project src/Sindico.Api -- --migrate    # cria/atualiza o banco local
dotnet run --project src/Sindico.Api --launch-profile http   # API em http://localhost:5081
pnpm --dir web install && pnpm --dir web dev     # site em http://localhost:5173 (proxy /api → 5081)
pnpm --dir web test                              # testes do site (Vitest)
pnpm --dir web mutation                          # mutação no site (StrykerJS, nota mínima 70)
```

O banco e a API usam portas diferentes das do Elo (5433 e 5080). O site usa a 5173, a mesma do site do Elo: só um dos dois sites roda por vez.

## Testes

Ver `docs/testes.md`. Regra de domínio nova vem com teste de unidade e, quando vale para qualquer entrada, com teste por propriedade em `tests/Sindico.UnitTests/Properties`.

Várias regras acima são conferidas por testes de arquitetura: se um deles falhar, corrige-se o código, não o teste. Não se baixa um mínimo de cobertura ou de mutação para passar.
