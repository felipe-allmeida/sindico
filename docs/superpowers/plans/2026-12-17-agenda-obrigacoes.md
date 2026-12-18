# Agenda de obrigações do prédio: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O prédio monta a agenda de prazos a partir de um catálogo legal (Porto Alegre e RS), com obrigações "a informar", antecedência por obrigação e aviso por e-mail na antecedência e no vencimento.

**Architecture:** Tudo no módulo Building. O catálogo é uma lista estática em `Domain/`, o perfil do prédio é uma tabela nova por condomínio, e os avisos são tarefas da fila agendadas com `NextAttemptAt` (nada lê vários prédios de uma vez). O site troca a "lista padrão" pela tela do catálogo.

**Tech Stack:** .NET (ASP.NET Core minimal API, EF Core, SQL Server), xUnit e FsCheck nos testes de propriedade, React + MUI + TanStack Query, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-17-agenda-obrigacoes-design.md`

## Global Constraints

- Regras do `AGENTS.md` valem em toda tarefa: `ITenantOwned` em toda tabela nova, filtro do condomínio nunca desligado, código e mensagens em inglês com o português em `Resources/<Classe>.pt-BR.resx` e `web/src/i18n/pt-BR.ts`, `/// <summary>` diz o que a coisa é, regras em `<remarks>`, hora sempre por `TimeProvider`, nome vindo de fora lido por `EnumName.TryParse`.
- Telas só com as peças de `web/src/components/design-system/`; sem `className` nem `style`; cores pelo nome da paleta.
- A antecedência fica entre 0 e 180 dias; o padrão é 30.
- A hora dos avisos é 8h no fuso de `CondoCalendar.Zone`.
- Os itens, as periodicidades, as antecedências, os tipos e as bases do catálogo são exatamente os das tabelas do spec (seções "Recorrentes" e "Instalação"). O texto em português é o da coluna "Item".
- Nenhuma tarefa baixa mínimo de cobertura ou de mutação. Teste de arquitetura que falha se corrige no código.
- Commits terminam com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Obrigação "a informar" em toda tela que lê `dueDate` (Início, compromissos, tabela de prazos, relatório do mês, contagem do menu): hoje elas assumem que a data existe. Com `null`, nada pode quebrar nem ordenar errado. Os testes de site da Tarefa 7 cobrem isso.
2. Concluir uma obrigação recorrente depois do vencimento, ou definir uma data já passada: nenhum aviso de "venceu" pode sair na hora. O teste de `ReminderSchedule` da Tarefa 5 cobre isso.
3. Duas abas aplicando o catálogo ao mesmo tempo não podem criar a mesma chave duas vezes. Índice único filtrado na Tarefa 3, com teste na Tarefa 4.
4. Uma obrigação concluída e reaberta pela mesma chave do catálogo: a obrigação cancelada (fechada) não bloqueia um novo `AddFromCatalog` da mesma chave. Teste na Tarefa 4.
5. Uma conclusão sem vencimento (`OnTime` nulo) no histórico e no cálculo de "no prazo" dos compromissos: ela não pode contar como atrasada. Testes nas Tarefas 1 e 7.

---

### Task 1: Obrigação "a informar" e antecedência própria (domínio)

**Files:**
- Modify: `src/Modules/Sindico.Building/Domain/Obligation.cs`
- Modify: `src/Modules/Sindico.Building/BuildingErrors.cs`, `src/Modules/Sindico.Building/Resources/BuildingErrors.pt-BR.resx`
- Test: `tests/Sindico.UnitTests/Building/ObligationTests.cs`, `tests/Sindico.UnitTests/Properties/ObligationProperties.cs` (create)

**Interfaces:**
- Produces:
  - `ObligationState.Pending = 5`
  - `Obligation.DefaultLeadDays = 30`, `Obligation.MaxLeadDays = 180`, `Obligation.CatalogKeyMaxLength = 40`. `DueSoonDays` sai.
  - `DateOnly? Obligation.DueDate`, `int Obligation.LeadDays`, `string? Obligation.CatalogKey`
  - `Obligation.Create(string? title, string? category, DateOnly? dueDate, int recurrenceMonths, string? notes, Guid createdBy, DateTimeOffset now, int leadDays = DefaultLeadDays)`. O vencimento continua obrigatório aqui.
  - `static Obligation Obligation.Pending(string title, ObligationCategory category, int recurrenceMonths, int leadDays, string catalogKey, Guid createdBy, DateTimeOffset now)`: cria sem vencimento (usada pelo catálogo).
  - `Error? Obligation.SetDueDate(DateOnly? dueDate)`
  - `DateOnly? ObligationCompletion.DueDate`, `bool? ObligationCompletion.OnTime`
  - `ObligationSummary(int Open, int Overdue, int DueSoon, int Pending)`
  - Erros novos: `BuildingErrors.InvalidLeadDays` ("building.invalid_lead_days", Validation) e `BuildingErrors.ObligationNotPending` ("building.obligation_not_pending", Conflict), com tradução.

- [ ] **Step 1: Escrever os testes que falham** em `ObligationTests.cs`, ajustando os que usam `DueSoonDays`:
  - `The_state_follows_the_lead_days`: com `leadDays: 60`, 61 dias antes → `Ok`, 60 → `DueSoon`, 0 → `DueSoon`, -1 → `Overdue`.
  - `Lead_days_outside_0_to_180_are_refused`: -1 e 181 → `InvalidLeadDays`; 0 e 180 aceitos; sem o argumento → 30.
  - `A_pending_obligation_has_no_due_date_and_is_pending`: `Obligation.Pending(...)` → `DueDate` nulo, `CatalogKey` guardada, `StateAt(today) == Pending`.
  - `Completing_a_pending_obligation_dates_the_next_one`: recorrência 12, concluir em `Today.AddDays(-400)` → `DueDate == doneOn.AddMonths(12)`, conclusão com `DueDate` nulo e `OnTime` nulo.
  - `Completing_a_pending_one_time_obligation_closes_it`.
  - `The_due_date_is_set_only_while_pending`: em "a informar", `SetDueDate(Today.AddDays(10))` → null e a data é gravada; na segunda vez → `ObligationNotPending`; `null`, antes de `EarliestDate` ou depois de `LatestDate` → `InvalidDate`; numa fechada → `ObligationClosed`.
  - `A_completion_on_time_is_measured_only_against_a_due_date`: `OnTime` é `true`, `false` ou `null`.
  - `The_summary_counts_pending_apart`: uma "a informar", uma vencida e uma a vencer → `(Open 3, Overdue 1, DueSoon 1, Pending 1)`.
- [ ] **Step 2: Escrever o teste de propriedade** `ObligationProperties.Due_soon_starts_exactly_lead_days_before` (FsCheck, no padrão de `tests/Sindico.UnitTests/Properties`): para quaisquer `leadDays` em [0, 180] e qualquer vencimento entre `EarliestDate+200` e `LatestDate-200`, `StateAt(due.AddDays(-leadDays-1)) == Ok`, `StateAt(due.AddDays(-leadDays)) == DueSoon`, `StateAt(due.AddDays(1)) == Overdue`.
- [ ] **Step 3: Rodar e ver falhar:** `dotnet test tests/Sindico.UnitTests --filter "FullyQualifiedName~Obligation"`. Esperado: erros de compilação ou falha nos testes novos.
- [ ] **Step 4: Implementar** no `Obligation.cs` as assinaturas acima. `StateAt`: fechada → `Closed`, sem vencimento → `Pending`, antes de hoje → `Overdue`, até `today.AddDays(LeadDays)` → `DueSoon`, senão `Ok`. `Complete` passa o `DueDate` atual (talvez nulo) para a conclusão. O XML doc de `ObligationState.Ok` passa a citar `LeadDays`.
- [ ] **Step 5: Rodar** o mesmo comando. Esperado: PASS. Rodar também `dotnet build` (avisos são erros) e corrigir quem lia `DueSoonDays` ou o `DueDate` não nulo (`ObligationResponse`, `CompletionResponse`, `ListObligations`), só para compilar. As formas novas das respostas vêm na Tarefa 4.
- [ ] **Step 6: Commit** `Obrigação a informar e antecedência própria no domínio (#52)`.

### Task 2: Catálogo e perfil do prédio (domínio)

**Files:**
- Create: `src/Modules/Sindico.Building/Domain/ObligationCatalog.cs`, `src/Modules/Sindico.Building/Domain/BuildingProfile.cs`
- Create: `src/Modules/Sindico.Building/Resources/ObligationCatalog.pt-BR.resx`
- Test: `tests/Sindico.UnitTests/Building/ObligationCatalogTests.cs`, `tests/Sindico.UnitTests/Building/BuildingProfileTests.cs`

**Interfaces:**
- Produces:
  - `enum CatalogSource { Law = 1, Standard = 2, Practice = 3 }`
  - `[Flags] enum Equipment { None = 0, Elevator = 1, PipedGas = 2, Generator = 4, Pool = 8, OwnStaff = 16 }`
  - `enum CatalogStage { Recurring = 1, Setup = 2 }`
  - `sealed record CatalogItem(string Key, string Title, ObligationCategory Category, int RecurrenceMonths, int LeadDays, CatalogSource Source, string Basis, Equipment Requires, CatalogStage Stage)`, em que `Title` e `Basis` são as chaves em inglês da tradução.
  - `static class ObligationCatalog { IReadOnlyList<CatalogItem> Items; CatalogItem? Find(string? key); bool Applies(CatalogItem item, Equipment has); bool ChosenByDefault(CatalogItem item, Equipment has); }`. `Applies` é verdadeiro quando `has` contém todos os flags de `Requires`. `ChosenByDefault` é `Stage == Recurring && Applies`.
  - `BuildingProfile : ITenantOwned, IChangeTracked` com `Guid Id`, `Guid CondoId`, `bool HasElevator, HasPipedGas, HasGenerator, HasPool, HasOwnStaff`, `Equipment Equipment` (calculado), `static BuildingProfile Create(DateTimeOffset now)`, `void Change(bool elevator, bool pipedGas, bool generator, bool pool, bool ownStaff)`.

- [ ] **Step 1: Escrever os testes que falham** em `ObligationCatalogTests`:
  - `Every_item_has_a_unique_key_and_an_accepted_recurrence`: chaves únicas, de até `Obligation.CatalogKeyMaxLength` caracteres; `RecurrenceMonths` em `Obligation.Recurrences`; os de `Setup` com repetição 0; `LeadDays` em [0, 180] e, nos recorrentes, menor que a repetição em dias (`RecurrenceMonths * 28`).
  - `The_catalog_has_the_items_of_the_spec`: as chaves exatas, na ordem das tabelas do spec (`ago`, `building-insurance`, `fire-permit`, … `pcmso`, depois `setup-assembly`, `setup-registry`, `setup-cnpj`, `setup-bank`, `setup-handover`, `setup-esocial`). Além disso, os pares `(RecurrenceMonths, LeadDays, Source)` de `fire-permit` (60, 60, Law), `water-tank` (6, 15, Law), `pool` (1, 5, Practice) e `pgr` (24, 30, Law).
  - `Equipment_decides_what_applies`: `elevator-ria` não vale para `Equipment.None` e vale para `Elevator`; `pgr`, `pcmso` e `setup-esocial` pedem `OwnStaff`; `gas-network` pede `PipedGas`; `generator` pede `Generator`; `pool` pede `Pool`; `ago` vale sempre.
  - `Setup_items_are_never_chosen_by_default`.
  - `Find_reads_only_exact_keys`: `Find("ago")` acha; `Find("AGO")`, `Find(" ago")` e `Find(null)` → null.
  - `Every_title_and_basis_has_a_Portuguese_translation`: para cada item, `IStringLocalizer` em pt-BR devolve texto diferente da chave para `Title` e para `Basis`, como em `tests/Sindico.UnitTests/Localization/LocalizationTests.cs`. Ali, acrescentar `ObligationCatalog` ao que se confere sobre sobra de tradução, se o teste tiver essa lista.
  - `BuildingProfileTests.Change_keeps_each_answer_and_the_equipment_follows`: `Change(true, false, false, true, true)` → `Equipment == Elevator | Pool | OwnStaff`; `Create` começa com tudo falso.
- [ ] **Step 2: Rodar e ver falhar:** `dotnet test tests/Sindico.UnitTests --filter "FullyQualifiedName~Catalog|FullyQualifiedName~BuildingProfile"`.
- [ ] **Step 3: Implementar** os dois arquivos e o `.resx`. O texto em português de cada `Title` vem da coluna "Item" do spec, e o de cada `Basis` da coluna "Base" (a nota "conferir" entra no texto da base). A categoria segue o tipo do item: alvará → `License`; laudo, inspeção e RIA → `Inspection`; seguro → `Insurance`; assembleias → `Assembly`; limpezas e manutenções → `Maintenance`; instalação → `Other`, menos `setup-assembly`, que é `Assembly`.
- [ ] **Step 4: Rodar** o mesmo comando. Esperado: PASS.
- [ ] **Step 5: Commit** `Catálogo de obrigações e perfil do prédio (#52)`.

### Task 3: Banco: colunas novas, perfil e a ligação da lista antiga

**Files:**
- Modify: `src/Modules/Sindico.Building/Infrastructure/Configurations.cs`
- Create: migração `dotnet ef migrations add ObligationCatalog -p src/Sindico.Persistence -s src/Sindico.Api`
- Test: `tests/Sindico.IntegrationTests/BuildingTests.cs`

**Interfaces:**
- Consumes: as entidades das Tarefas 1 e 2.
- Produces: tabela `building_profiles`, com índice único em `condo_id`; em `obligations`, `due_date` aceitando nulo, `lead_days int not null default 30` e `catalog_key nvarchar(40) null`, com índice único filtrado `(condo_id, catalog_key) WHERE catalog_key IS NOT NULL AND closed_at IS NULL`; em `obligation_completions`, `due_date` aceitando nulo.

- [ ] **Step 1: Configurar** `BuildingProfileConfiguration` (tabela `building_profiles`) e as colunas novas em `ObligationConfiguration`, no padrão do arquivo.
- [ ] **Step 2: Gerar a migração** e acrescentar ao `Up`, depois das mudanças de coluna, um `migrationBuilder.Sql` que preenche `catalog_key` nas obrigações abertas cujo `LTRIM(RTRIM(title))` é igual (com a collation do banco, sem diferença de maiúsculas) a um título da lista antiga. Os pares:
  `AVCB (alvará dos bombeiros)` → `fire-permit`, `Seguro do prédio` → `building-insurance`, `Inspeção dos elevadores` → `elevator-ria`, `Laudo do para-raios` → `lightning`, `Limpeza das caixas d'água` → `water-tank`, `Recarga dos extintores` → `extinguishers`, `Dedetização` → `pest-control`, `Assembleia geral ordinária` → `ago`, `Teste das mangueiras de incêndio` → `fire-hoses`, `Manutenção do portão e do interfone` → `gate-intercom`, `Análise da água da piscina` → `pool`, `Limpeza da caixa de gordura` → `grease-trap`.
  Se um prédio tiver duas abertas com o mesmo título, só a de vencimento mais próximo recebe a chave (por causa do índice único). O `Down` desfaz só o esquema.
- [ ] **Step 3: Escrever o teste** `BuildingTests.Old_standard_list_obligations_are_linked_to_the_catalog`, se o fixture de integração permitir rodar SQL antes da migração. Se não permitir, conferir à mão no banco local: `docker compose up -d`, criar uma obrigação "Seguro do prédio" com a versão anterior, rodar `dotnet run --project src/Sindico.Api -- --migrate` e verificar que `catalog_key = 'building-insurance'`. Anotar no commit qual dos dois foi feito.
- [ ] **Step 4: Rodar** `dotnet build` e `dotnet test tests/Sindico.ArchitectureTests`. Esperado: PASS (`BuildingProfile` é `ITenantOwned`, então não entra em `GlobalEntities`).
- [ ] **Step 5: Commit** `Banco da agenda de obrigações (#52)`.

### Task 4: Rotas do perfil, do catálogo e do vencimento

**Files:**
- Create: `src/Modules/Sindico.Building/Endpoints/Profile/GetProfile.cs`, `src/Modules/Sindico.Building/Endpoints/Profile/SaveProfile.cs`
- Create: `src/Modules/Sindico.Building/Endpoints/Obligations/ListCatalog.cs`, `AddFromCatalog.cs`, `SetObligationDueDate.cs`
- Modify: `CreateObligation.cs`, `ListObligations.cs`, `src/Modules/Sindico.Building/Endpoints/BuildingResponses.cs`, `BuildingErrors.cs` com o `.resx`
- Test: `tests/Sindico.IntegrationTests/ObligationCatalogTests.cs` (create), `tests/Sindico.IntegrationTests/TenantIsolation/Probes.cs`

**Interfaces:**
- Consumes: Tarefas 1 a 3.
- Produces (JSON em camelCase, como o resto da API):
  - `GET /building/profile` (`building:read`) e `PUT /building/profile` (`building:write`), com o corpo e a resposta `BuildingProfileResponse(bool HasElevator, bool HasPipedGas, bool HasGenerator, bool HasPool, bool HasOwnStaff)`. Sem linha gravada, o GET devolve tudo falso, e o PUT cria a linha.
  - `GET /building/obligations/catalog` (`building:write`) → `IReadOnlyList<CatalogItemResponse>`, em que `CatalogItemResponse(string Key, string Title, string Category, int RecurrenceMonths, int LeadDays, string Source, string Basis, string Stage, IReadOnlyList<string> Requires, bool Applies, bool ChosenByDefault, bool InAgenda, string? CancelReason)`. `Title` e `Basis` vêm traduzidos. `InAgenda` diz se há obrigação aberta com a chave. `CancelReason` é o motivo da cancelada mais recente com a chave, quando não está na agenda.
  - `POST /building/obligations/catalog` (`building:write`), com o corpo `AddFromCatalogRequest(IReadOnlyList<string>? Keys)`, → 200 com `IReadOnlyList<ObligationResponse>` das criadas. Uma chave desconhecida faz tudo ser recusado com `BuildingErrors.UnknownCatalogItem` ("building.unknown_catalog_item", Validation). Uma chave já aberta é pulada. Lista vazia ou nula → `BuildingErrors.NothingChosen` ("building.nothing_chosen", Validation). Cada obrigação é criada por `Obligation.Pending`, com o título traduzido no idioma do pedido.
  - `PUT /building/obligations/{id}/due-date` (`building:write`), com o corpo `SetDueDateRequest(DateOnly? DueDate)`, → 200 com `ObligationResponse`.
  - `CreateObligationRequest` ganha `int? LeadDays` (nulo → 30).
  - `ObligationResponse(Guid Id, string Title, string Category, DateOnly? DueDate, int RecurrenceMonths, int LeadDays, string Notes, string State, DateOnly? LastDoneOn, string? CancelReason, string? CatalogKey, string? Source, string? Basis, IReadOnlyList<CompletionResponse> Completions)`, em que `Source` e `Basis` são lidos do catálogo pela chave.
  - `CompletionResponse.DueDate` e `CompletionResponse.OnTime` aceitam nulo.
  - `ObligationsResponse(int Open, int Overdue, int DueSoon, int Pending, IReadOnlyList<ObligationResponse> Items)`. A ordem: abertas "a informar" primeiro (por título), depois as abertas por vencimento, depois as fechadas.

- [ ] **Step 1: Escrever os testes de integração que falham** em `ObligationCatalogTests` (Category Integration, no padrão de `BuildingTests`):
  - `The_catalog_follows_the_profile`: sem perfil, `elevator-ria` tem `applies: false`; depois de `PUT /building/profile` com `hasElevator: true`, tem `applies: true` e `chosenByDefault: true`; `setup-cnpj` tem `chosenByDefault: false`.
  - `Adding_from_the_catalog_creates_pending_obligations_once`: POST com `["ago", "fire-permit"]` → 2 criadas, com `state: "Pending"`, `dueDate: null`, `leadDays` 30 e 60 e título em português ("Assembleia geral ordinária…"); o mesmo POST de novo → 0 criadas; `GET /building/obligations` → `pending: 2`.
  - `Two_adds_at_once_create_each_key_once`: dois POST simultâneos com `["ago"]` → uma obrigação `ago` aberta; o perdedor recebe 200 com lista vazia ou 409, mas nunca 500.
  - `A_cancelled_catalog_obligation_can_come_back`: adicionar `pool`, cancelar com motivo, o GET do catálogo mostra `inAgenda: false` com `cancelReason`, e um novo POST de `pool` cria outra.
  - `An_unknown_key_refuses_the_whole_request`: `["ago", "nope"]` → 400 e nada criado.
  - `The_due_date_of_a_pending_obligation_is_set_once`: PUT de `due-date` → 200 e `state` `Ok` ou `DueSoon`; um segundo PUT → 409.
  - `A_resident_cannot_read_the_catalog_nor_change_the_profile`: morador → 403 nas duas rotas de escrita e 200 no `GET /building/profile`.
  - Em `Probes.cs`, uma sonda para cada rota nova (`Own` para as sem id; `Foreign` para `due-date` com o id de obrigação do outro prédio). O sweep de `TenantIsolationTests` falha se faltar sonda.
- [ ] **Step 2: Rodar e ver falhar:** `dotnet test tests/Sindico.IntegrationTests --filter "FullyQualifiedName~ObligationCatalogTests|FullyQualifiedName~TenantIsolation"` (Docker ligado).
- [ ] **Step 3: Implementar** as rotas, um arquivo por caso de uso, no padrão de `CreateObligation.cs`. Traduzir com `IStringLocalizer<ObligationCatalog>`. A corrida do POST é resolvida pelo índice único da Tarefa 3: pegar a `DbUpdateException` de chave duplicada e responder com o que foi criado, ou com 409 `BuildingErrors.ObligationClosed`; o teste aceita os dois.
- [ ] **Step 4: Rodar** o mesmo comando, além de `dotnet test tests/Sindico.IntegrationTests --filter "FullyQualifiedName~BuildingTests"` para os testes de prazo que já existiam. Esperado: PASS.
- [ ] **Step 5: Commit** `Rotas do catálogo, do perfil e do vencimento a informar (#52)`.

### Task 5: Tarefa agendada na fila e regra de horário dos avisos

**Files:**
- Modify: `src/Sindico.Common/Jobs/Jobs.cs`, `src/Sindico.Persistence/Jobs/JobQueue.cs`, `src/Sindico.Persistence/Jobs/QueuedJob.cs`
- Create: `src/Modules/Sindico.Building/Domain/ReminderSchedule.cs`
- Test: `tests/Sindico.IntegrationTests/JobTests.cs`, `tests/Sindico.UnitTests/Building/ReminderScheduleTests.cs`

**Interfaces:**
- Produces:
  - `IJobQueue.Enqueue<TJob>(TJob job, DateTimeOffset? notBefore = null)`: `notBefore` preenche `NextAttemptAt`, e um valor no passado vale como agora.
  - `enum ReminderStage { Ahead = 1, Due = 2 }`
  - `static IReadOnlyList<(ReminderStage Stage, DateTimeOffset At)> ReminderSchedule.For(DateOnly dueDate, int leadDays, DateTimeOffset now)`

- [ ] **Step 1: Escrever os testes que falham** em `ReminderScheduleTests`. Com `now = 2026-12-17 15:00 -03:00`, convertido para UTC:
  - Vencimento em 2027-03-01, antecedência 30 → `Ahead` em 2027-01-30 08:00 -03:00 e `Due` em 2027-03-01 08:00 -03:00.
  - Vencimento em 2027-01-05, antecedência 30 (o dia da antecedência já passou) → `Ahead` em `now` e `Due` em 2027-01-05 08:00.
  - Vencimento hoje → só `Due`, em `now` (8h já passou).
  - Vencimento ontem → lista vazia.
  - Antecedência 0 → só `Due`.
- [ ] **Step 2: Escrever o teste que falha** `JobTests.A_job_queued_for_later_waits_for_its_time`: com o relógio falso do fixture, enfileirar uma tarefa de teste com `notBefore = agora + 2h`, rodar o executor e ver que não foi feita; avançar o relógio 2h e ver que foi feita uma vez.
- [ ] **Step 3: Rodar e ver falhar:** `dotnet test tests/Sindico.UnitTests --filter "FullyQualifiedName~ReminderSchedule"` e `dotnet test tests/Sindico.IntegrationTests --filter "FullyQualifiedName~JobTests"`.
- [ ] **Step 4: Implementar.** `QueuedJob` ganha um construtor com `notBefore`. `ReminderSchedule.For` converte "8h do dia" com `CondoCalendar.Zone`. O XML doc de `IJobQueue` ganha em `<remarks>` uma linha sobre o agendamento. Atualizar a seção "Tarefas em segundo plano" de `docs/arquitetura.md`: uma tarefa pode ser agendada para uma hora.
- [ ] **Step 5: Rodar** os mesmos comandos. Esperado: PASS.
- [ ] **Step 6: Commit** `Tarefa da fila agendada para uma hora (#52)`.

### Task 6: Aviso de vencimento por e-mail

**Files:**
- Create: `src/Modules/Sindico.Building/Infrastructure/ObligationReminders.cs` (o registro da tarefa, o agendador e o handler)
- Create: `src/Modules/Sindico.Building/Resources/Infrastructure/ObligationReminderSender.pt-BR.resx`, no mesmo caminho do `.resx` do `UrgentAlert` em Tickets
- Modify: `CreateObligation.cs`, `CompleteObligation.cs`, `SetObligationDueDate.cs`; `src/Sindico.Api/Startup/Core.cs` (`AddJob`); a migração da Tarefa 3 ou uma nova (`ObligationReminderBackfill`)
- Test: `tests/Sindico.IntegrationTests/ObligationReminderTests.cs` (create)

**Interfaces:**
- Consumes: `ReminderSchedule.For`, `IJobQueue.Enqueue(job, notBefore)`, `ITeamDirectory.HandlersAsync`, `IEmailSender`, `ISendOnce`.
- Produces:
  - `sealed record ObligationReminder(Guid ObligationId, DateOnly DueDate, int LeadDays, ReminderStage Stage) : IJob`, com `Kind = "obligation-reminder"`.
  - `static void ObligationReminders.Schedule(IJobQueue queue, Obligation obligation, DateTimeOffset now)`: não faz nada sem vencimento ou com a obrigação fechada; senão, enfileira cada par de `ReminderSchedule.For`.
  - `sealed class ObligationReminderSender : IJobHandler<ObligationReminder>`.

- [ ] **Step 1: Escrever os testes que falham** em `ObligationReminderTests`, com o relógio falso e o `IEmailSender` de captura usado pelos testes do chamado urgente:
  - `A_reminder_goes_ahead_and_on_the_day_once_each`: criar uma obrigação que vence em 40 dias com antecedência 30; avançar 10 dias e rodar o executor → um e-mail para cada pessoa da equipe e para o síndico, com o título e a data; rodar de novo → nenhum e-mail a mais; avançar até o dia → um e-mail de "vence hoje" para cada um.
  - `A_completed_obligation_is_not_reminded`: concluir antes do dia da antecedência → nenhum e-mail para o vencimento antigo, e os avisos do vencimento novo ficam agendados.
  - `Setting_a_past_due_date_sends_nothing`: uma "a informar" com vencimento definido para ontem → nenhum e-mail.
  - `A_reminder_reaches_only_its_own_condo`: dois prédios com obrigações no mesmo dia → cada e-mail só para a equipe do próprio prédio.
  - `Without_email_the_reminder_is_skipped_quietly`: com `IsConfigured` falso, a tarefa termina sem erro e sem enviar.
- [ ] **Step 2: Rodar e ver falhar:** `dotnet test tests/Sindico.IntegrationTests --filter "FullyQualifiedName~ObligationReminderTests"`.
- [ ] **Step 3: Implementar.** O handler carrega a obrigação; se ela não existe, está fechada, ou tem outro `DueDate` ou outro `LeadDays`, não faz nada. Sem e-mail configurado, sai. Para cada endereço de `HandlersAsync`, chama `ISendOnce.FirstTimeAsync(address)` e só então envia. Os textos, em inglês, ficam em constantes documentadas, como no `UrgentAlert`:
  - assunto `Ahead`: `"{0} is due on {1:dd/MM/yyyy} in {2}"`
  - assunto `Due`: `"{0} is due today in {1}"`
  - corpo: título, vencimento, base legal (quando vem do catálogo) e "Record it in Deadlines when it is done."

  A tradução vai no `.resx`. `Schedule` é chamado em `CreateObligation`, `CompleteObligation` (vencimento novo) e `SetObligationDueDate`, antes do `SaveChangesAsync`.
- [ ] **Step 4: Dar avisos às obrigações que já existem** com `migrationBuilder.Sql`: para cada obrigação aberta com `due_date >= CAST(SYSUTCDATETIME() AS date)`, inserir em `queued_jobs` uma linha `Due` e, se `lead_days > 0`, uma `Ahead`, com `kind = 'obligation-reminder'`, o `payload` igual ao que `JsonSerializer.Serialize(new ObligationReminder(...))` produz (conferir o formato num teste de unidade que serializa um exemplo e compara com a string que o SQL monta) e `next_attempt_at` pela mesma regra de `ReminderSchedule` (8h de Brasília = 11h UTC; o dia da antecedência já passado → agora). Conferir no banco local, como no Step 3 da Tarefa 3.
- [ ] **Step 5: Rodar** o comando do Step 2 e `dotnet test --filter "Category!=Integration"`. Esperado: PASS.
- [ ] **Step 6: Atualizar** `docs/roadmap.md`: o item de antecedência própria (marco 3) fica marcado como feito, e a pendência do e-mail em produção passa a citar também os avisos de prazo.
- [ ] **Step 7: Commit** `Aviso de vencimento das obrigações por e-mail (#52)`.

### Task 7: Site: prazos com "a informar", antecedência e etiquetas

**Files:**
- Modify: `web/src/api/types.ts`, `web/src/api/queries.ts`
- Modify: `web/src/components/features/obligations/Deadlines.tsx`, `DeadlinesTable.tsx`, `ObligationRow.tsx`, `NewObligation.tsx`, `DoneForm.tsx`
- Create: `web/src/components/features/obligations/PendingObligations.tsx`, `web/src/components/features/obligations/DueDateForm.tsx`
- Delete: `web/src/components/features/obligations/StandardList.tsx`, com as traduções que só ele usava
- Modify: `web/src/components/features/building/ObligationsLine.tsx`, `web/src/components/features/home/{ObligationsCard,pending,summary}.ts(x)`, `web/src/components/features/commitments/useCommitmentRows.tsx`, `web/src/layout/useMenuCounts.ts`, `web/src/lib/labels.ts`, `web/src/i18n/pt-BR.ts`
- Test: os `*.test.tsx` vizinhos e `web/src/pages/obligations/ObligationsPage.test.tsx`

**Interfaces:**
- Consumes: as formas JSON da Tarefa 4.
- Produces:
  - Tipos: `ObligationState` com `'Pending'`; `Obligation.dueDate: string | null`, `leadDays: number`, `catalogKey: string | null`, `source: CatalogSource | null`, `basis: string | null`; `Obligations.pending`; `type CatalogSource = 'Law' | 'Standard' | 'Practice'`; `CatalogItem` e `BuildingProfile` espelhando a Tarefa 4.
  - Queries: `useBuildingProfile()`, `useSaveBuildingProfile()`, `useObligationCatalog()`, `useAddFromCatalog()`, `useSetObligationDueDate()`, todas invalidando `[...keys.building, 'obligations']`. `useCreateObligation` aceita `leadDays`.
  - `sourceLabel(source: CatalogSource): string` em `lib/labels.ts` ("Lei", "Norma", "Recomendação").

- [ ] **Step 1: Escrever os testes que falham:**
  - `ObligationsPage.test.tsx`: com uma obrigação "a informar" e uma vencida, o grupo "A informar (1)" aparece antes, com os botões "Informar a última vez" e "Nunca foi feito"; a vencida não aparece no grupo; a contagem mostra "A informar 1".
  - Sem obrigação vinda do catálogo (`catalogKey` nulo em todas), aparece o cartão "Montar a agenda pelo catálogo" com link para `/obligations/catalog`. Com alguma, aparece só o link "Catálogo de obrigações".
  - "Nunca foi feito" abre `DueDateForm` e chama `PUT .../due-date` com a data.
  - Uma obrigação do catálogo mostra a etiqueta "Lei" e a base.
  - `NewObligation` envia `leadDays` e recusa valores fora de 0 a 180 com mensagem.
  - `ObligationsCard`, `useCommitmentRows` e `useMenuCounts`: com `dueDate: null`, nada quebra, a "a informar" não conta como vencida e o card mostra "a informar".
  - Uma conclusão com `onTime: null` aparece no histórico sem "no prazo" nem "atrasada".
  - Nenhum teste nem import cita mais `StandardList`.
- [ ] **Step 2: Rodar e ver falhar:** `pnpm --dir web test -- obligations home commitments`.
- [ ] **Step 3: Implementar** com as peças do sistema de design. `PendingObligations` é um `Card` com `List dividers` de `ListItem`. "Informar a última vez" reaproveita `DoneForm` (o rótulo de data vira "Quando foi feito da última vez"). `StatusTag` mostra a fonte. A contagem "Due in 30 days" vira "Due soon". Ordenar as abertas tratando `dueDate` nulo como primeiro.
- [ ] **Step 4: Rodar** `pnpm --dir web test` e `pnpm --dir web build` (ou `tsc`, conforme o `package.json`). Esperado: PASS, incluindo `web/src/test/design.test.ts` e o teste de traduções.
- [ ] **Step 5: Commit** `Prazos a informar e antecedência no site (#52)`.

### Task 8: Site: tela do catálogo

**Files:**
- Create: `web/src/pages/obligation-catalog/ObligationCatalogPage.tsx`, `ObligationCatalogPage.test.tsx`
- Create: `web/src/components/features/obligations/CatalogPicker.tsx`, `BuildingProfileForm.tsx`
- Modify: `web/src/app/routing/routes.tsx` (rota `/obligations/catalog`, fora do menu, só para quem tem `building:write`), `web/src/i18n/pt-BR.ts`

**Interfaces:**
- Consumes: as queries da Tarefa 7.

- [ ] **Step 1: Escrever os testes que falham** em `ObligationCatalogPage.test.tsx`:
  - Mostra a frase "Confira a lista com o responsável técnico do prédio. Os prazos partem da lei de Porto Alegre e do Rio Grande do Sul."
  - As cinco caixas de "O prédio tem" vêm do perfil. Marcar "Elevador" chama `PUT /building/profile`, e o item do RIA passa a aparecer marcado.
  - Os grupos "Recorrentes" e "Instalação (prédio recém-entregue)" aparecem, com a instalação desmarcada.
  - Um item `inAgenda` aparece sem caixa, com "Já está na agenda". Um item com `cancelReason` aparece desmarcado, com o motivo.
  - O botão diz "Adicionar N à agenda" com o número de marcados, envia as chaves marcadas e volta para `/obligations` com `Done`.
  - Sem nada marcado, o botão avisa "Escolha ao menos um prazo." e não envia.
  - Morador que abre a rota cai no "não encontrado", como as outras rotas da equipe.
- [ ] **Step 2: Rodar e ver falhar:** `pnpm --dir web test -- obligation-catalog`.
- [ ] **Step 3: Implementar** com `Page`, `PageHeader`, `Card`, `Checkbox`, `List dividers`, `ListItem`, `StatusTag`, `Button` e `Done`, com largura máxima de 820px. Se faltar alguma peça, ela nasce em `components/design-system/`, com exemplo em `/design`.
- [ ] **Step 4: Rodar** `pnpm --dir web test` e o build. Esperado: PASS.
- [ ] **Step 5: Commit** `Tela do catálogo de obrigações (#52)`.

### Task 9: Documentos, gates e conferência no navegador

**Files:**
- Modify: `AGENTS.md` (vocabulário: `BuildingProfile` = o que o prédio tem, que decide o catálogo; `ObligationCatalog` = lista de obrigações legais e técnicas; `CatalogItem` = um item dela; `ObligationReminder` = aviso de vencimento), `docs/arquitetura.md` (tabelas `building_profiles` e as colunas novas de `obligations`), `docs/testes.md`, se listar as regras de obrigação.

- [ ] **Step 1: Atualizar os documentos** acima.
- [ ] **Step 2: Rodar os gates** com a skill `sindico-quality` (build, testes com cobertura, auditorias e mutação nos arquivos mudados, passados pelo caminho, porque `--since` não muta nada no worktree). Esperado: tudo acima do mínimo. Os gates que não puderem rodar são anotados.
- [ ] **Step 3: Revisar** com a skill `sindico-review` e corrigir o que for confirmado.
- [ ] **Step 4: Conferir no navegador** com a skill `sindico-verify`. Como síndico: montar a agenda de um prédio novo pelo catálogo, informar a última vez de um item, usar "Nunca foi feito" em outro, conferir as contagens no Início e nos compromissos. Como morador: ver os prazos sem os botões e sem acesso ao catálogo. Console sem erro.
- [ ] **Step 5: Commit** `Documentos da agenda de obrigações (#52)`.
