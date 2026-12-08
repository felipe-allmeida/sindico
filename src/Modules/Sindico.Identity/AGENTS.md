# Sindico.Identity

**Propósito.** Condomínios, pessoas, vínculo de cada pessoa com um condomínio (papel) e login por código no e-mail.

**Limites.**
- O condomínio é o inquilino. `Condo`, `User` e `LoginCode` não têm filtro de condomínio; `Membership` tem.
- `IgnoreQueryFilters()` só é permitido em `Endpoints/Auth/SessionStart.cs`, que dá a sessão a quem já provou o e-mail (por código ou pelo Google). Um teste de arquitetura falha se aparecer em outro lugar.
- O celular fica em `Membership` (por prédio), não em `User`: o síndico de um prédio não muda o número com que a pessoa fala em outro. `Infrastructure/PhoneDirectory.cs` acha a pessoa pelo celular em todos os prédios e é a outra exceção ao filtro, porque a conversa começa antes de haver prédio escolhido.
- O morador nunca recebe `members:read`. Só o síndico dá os papéis de equipe e de síndico (`RolePermissions.CanGrant`), e ninguém muda o próprio papel.
- Este módulo não emite o token: pede a `ITokenIssuer`, implementado em `Sindico.Api`.

**Arquivos-chave.** `Domain/Role.cs` (papéis e permissões), `Domain/LoginCode.cs` (regras do código), `Domain/Phone.cs` (como o celular é guardado e comparado), `Endpoints/Auth/*`, `Endpoints/Admin/SimulateChat` (simulador de conversa, só do administrador).
