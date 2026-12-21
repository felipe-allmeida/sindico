# Sindico.Units

**Propósito.** As unidades do condomínio (parte, bloco e número), o vínculo de cada pessoa com a unidade (proprietário, inquilino, morador ou operador de temporada) e a importação das duas coisas por arquivo.

**Limites.**
- Bloco e número são guardados normalizados (`UnitLabel.Normalize`) e são únicos no condomínio.
- `/units` devolve só os ids das pessoas. Nome e e-mail vêm de `/members`, que tem permissão própria.
- `/my/units` não pede permissão: cada pessoa vê as próprias unidades.
- Outros módulos perguntam quem é ligado a cada unidade por `IUnitDirectory`, só com identificadores.
- Este módulo não conhece o Identity. Para saber se uma pessoa é do condomínio, pergunta a `IMemberDirectory`.
- Uma pessoa pode estar em várias unidades (`Occupancy` é única por unidade e pessoa). O operador de temporada é isso com `ResidentKind.Operator`.
- Importação (`/units/import/read`, `/check` e `/units/import`): nada é guardado entre ler e gravar; a tela manda as linhas de volta. Pede `units:write` e `members:manage` juntas, porque cadastra pessoas.
- Planilha com cabeçalho reconhecível é lida sem a IA (`RosterTable`). O resto e todo PDF passam por `IRosterReader` (implementado no Conversation), e e-mail ou celular que não esteja escrito no arquivo sai marcado (`RosterEvidence`).
- Importar de novo não duplica: unidade por parte, bloco e número; pessoa pelo e-mail; vínculo por unidade e pessoa. A pessoa é cadastrada por `IResidentRegistry` (Identity), sempre como morador; quem já existe mantém nome e papel.
- Pessoa sem e-mail fica de fora e a tela avisa: o cadastro exige e-mail.
- Editar unidade (`PUT /units/{id}`) mantém as pessoas ligadas; outra unidade com a mesma parte, bloco e número é conflito. Apagar (`DELETE /units/{id}`) leva junto os vínculos de moradores quando nenhum `IUnitHistory` encontra registros da unidade: votos e reservas (Building), chamados das pessoas ligadas (Tickets), pagamentos com o número dela (Finance) ou cadastros de funcionários associados (Identity).
- Quando uma pessoa sai do prédio, `Infrastructure/UnitDepartures.cs` (um `IMembershipObserver`) tira os vínculos dela com as unidades.

**Arquivos-chave.** `Domain/Unit.cs`, `Endpoints/Units/*`, `Domain/Roster.cs`, `Infrastructure/RosterDesk.cs`, `Endpoints/Import/*`.
