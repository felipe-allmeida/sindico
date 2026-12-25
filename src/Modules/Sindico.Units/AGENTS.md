# Sindico.Units

**Propósito.** As unidades do condomínio (parte, bloco e número), o vínculo de cada pessoa com a unidade (proprietário, inquilino, morador ou operador de temporada) e a importação das duas coisas por arquivo.

**Limites.**
- Bloco e número são guardados normalizados (`UnitLabel.Normalize`) e são únicos no condomínio.
- `/units` devolve só os ids das pessoas. Nome e e-mail vêm de `/members`, que tem permissão própria.
- `/my/units` não pede permissão: cada pessoa vê as próprias unidades.
- A tela de Unidades lê o prédio em três consultas: `GET /units/map` (uma torre, unidade por unidade, com quantas pessoas e se falta telefone, sem nenhum nome, mais as contagens do prédio), `GET /units/cards` (as unidades de um andar, de um filtro ou de uma busca com os nomes, 60 por vez) e `GET /units/{id}` (uma unidade com os contatos). As duas últimas pedem `units:read` e `members:read` juntas e registram o acesso (`unit_people`); uma unidade sem ninguém não grava linha.
- A linha em que a unidade é desenhada vem do número (`FloorPlan`): 101 é o 1º andar; numeração corrida (algum número terminado em 00, ou abaixo de 100) vai de 50 em 50; o resto fica sem grupo ("Outras"). Com inquilino ou operador de temporada, o proprietário sai como quem não mora na unidade (`Residence`): é dedução, não dado guardado.
- Os condomínios do prédio são o cadastro `Part` (`GET`/`PUT /units/layout`), com a palavra que o prédio usa para as construções (`BuildingLayout.BlockWord`). Unidade só aceita parte cadastrada (`PartDirectory.AcceptsAsync`). Corrigir um nome move as unidades e avisa os `IPartObserver` (contas). As regras da lista ficam em `PartList.Plan`.
- Várias unidades de uma vez (`POST /units/range/plan` e `/units/range`): torres, primeira e última unidade, modo e números que não existem são lidos por `UnitRange.Read`, com teto de 20 mil. O plano não grava nada.
- Outros módulos perguntam quem é ligado a cada unidade por `IUnitDirectory`, só com identificadores.
- Este módulo não conhece o Identity. Para saber se uma pessoa é do condomínio, pergunta a `IMemberDirectory`.
- Uma pessoa pode estar em várias unidades (`Occupancy` é única por unidade e pessoa). O operador de temporada é isso com `ResidentKind.Operator`.
- Importação (`/units/import/read`, `/check` e `/units/import`): nada é guardado entre ler e gravar; a tela manda as linhas de volta. Pede `units:write` e `members:manage` juntas, porque cadastra pessoas.
- Planilha com cabeçalho reconhecível é lida sem a IA (`RosterTable`). O resto e todo PDF passam por `IRosterReader` (implementado no Conversation), e e-mail ou celular que não esteja escrito no arquivo sai marcado (`RosterEvidence`).
- Importar de novo não duplica: unidade por parte, bloco e número; pessoa pelo e-mail; vínculo por unidade e pessoa. A pessoa é cadastrada por `IResidentRegistry` (Identity), sempre como morador; quem já existe mantém nome e papel.
- Pessoa sem e-mail fica de fora e a tela avisa: o cadastro exige e-mail.
- Editar unidade (`PUT /units/{id}`) mantém as pessoas ligadas; outra unidade com a mesma parte, bloco e número é conflito. Apagar (`DELETE /units/{id}`) leva junto os vínculos de moradores quando nenhum `IUnitHistory` encontra registros da unidade: votos e reservas (Building), chamados das pessoas ligadas (Tickets), pagamentos com o número dela (Finance) ou cadastros de funcionários associados (Identity).
- Adicionar pessoa (`POST /units/{id}/people`) cadastra e liga em uma operação só, por `IResidentRegistry`: a pessoa é reconhecida pelo e-mail, quem já está no prédio só é ligado (nome, papel e telefone ficam), quem entra é sempre morador, e telefone de outra pessoa é recusado. Pede `units:write` e `members:manage` juntas.
- "Saiu da unidade" (`GET` e `POST /units/{id}/residents/{userId}/exit`, com as mesmas duas permissões): `UnitExit.Access` decide. Morador sem outra unidade sai do prédio junto, por `IMemberExit` (Identity), na mesma operação; quem tem outra unidade ou papel diferente de morador só perde o vínculo. O `GET` diz o que vai acontecer e quantas reservas seriam canceladas (`IUpcomingBookings`, Building), sem mudar nada. `DELETE /units/{id}/residents/{userId}` continua tirando só o vínculo.
- Quando uma pessoa sai do prédio, `Infrastructure/UnitDepartures.cs` (um `IMembershipObserver`) tira os vínculos dela com as unidades.

**Arquivos-chave.** `Domain/Unit.cs`, `Domain/Part.cs`, `Domain/FloorPlan.cs`, `Domain/UnitRange.cs`, `Endpoints/Units/*`, `Endpoints/Layout/*`, `Domain/Roster.cs`, `Infrastructure/RosterDesk.cs`, `Endpoints/Import/*`.
