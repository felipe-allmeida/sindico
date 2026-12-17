# Sindico.Identity

**Propósito.** Condomínios, pessoas, vínculo de cada pessoa com um condomínio (papel) e login por código no e-mail.

**Limites.**
- O condomínio é o inquilino. `Condo`, `User` e `LoginCode` não têm filtro de condomínio; `Membership` tem.
- `IgnoreQueryFilters()` só é permitido em `Endpoints/Auth/SessionStart.cs`, que dá a sessão a quem já provou o e-mail (por código ou pelo Google) e lista os condomínios da própria pessoa (para escolher na entrada, em `/me` e na troca). As outras exceções do módulo são `Endpoints/Admin/ListCondos.cs` (a lista de prédios do administrador, com o síndico e a contagem de pessoas de cada um), `Infrastructure/PhoneDirectory.cs` (abaixo) e `Infrastructure/SharedAccounts.cs`, que só responde se a pessoa também está em outro condomínio, para a troca de e-mail ser recusada nesse caso. Um teste de arquitetura falha se aparecer em outro lugar.
- Quem está em mais de um condomínio escolhe na entrada: a API responde `auth.condo_required` com a lista em `condos`, e o site manda a mesma prova de novo com `condoId`. O código do e-mail só é gasto quando a entrada termina. Depois, `POST /auth/switch-condo` troca a sessão de condomínio sem estender o prazo dela.
- O celular fica em `Membership` (por prédio), não em `User`: o síndico de um prédio não muda o número com que a pessoa fala em outro. `Infrastructure/PhoneDirectory.cs` acha a pessoa pelo celular em todos os prédios e é a outra exceção ao filtro, porque a conversa começa antes de haver prédio escolhido.
- O morador nunca recebe `members:read`. Só o síndico dá os papéis de equipe e de síndico (`RolePermissions.CanGrant`), e ninguém muda o próprio papel.
- Tirar pessoa do prédio, trocar papel e trocar e-mail passam todos por `Infrastructure/MemberDesk.cs`, com as regras em `Domain/MembershipRules.cs`: ninguém age sobre si mesmo, a equipe nunca age sobre síndico ou equipe (nem troca o e-mail deles, o que daria a entrada na conta), e o prédio nunca fica sem síndico. Tirar a pessoa apaga o `Membership` e mantém o `User`, os chamados e o registro de alterações.
- Antes de gravar, `MemberDesk` avisa cada `IMembershipObserver` (em `Sindico.Common`) que a pessoa sai ou troca de e-mail, na mesma gravação. O Units tira a pessoa das unidades assim. Quem precisar encerrar algo da pessoa (aparelhos lembrados, por exemplo) implementa a interface e se registra em `Sindico.Api/Startup/Core.cs`.
- Este módulo não emite o token: pede a `ITokenIssuer`, implementado em `Sindico.Api`.

**Arquivos-chave.** `Domain/Role.cs` (papéis e permissões), `Domain/LoginCode.cs` (regras do código), `Domain/Phone.cs` (como o celular é guardado e comparado), `Endpoints/Auth/*`, `Endpoints/Admin/SimulateChat` (simulador de conversa, só do administrador).
