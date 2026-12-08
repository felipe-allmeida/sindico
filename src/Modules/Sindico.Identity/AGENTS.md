# Sindico.Identity

**Propósito.** Condomínios, pessoas, vínculo de cada pessoa com um condomínio (papel) e login por código no e-mail.

**Limites.**
- O condomínio é o inquilino. `Condo`, `User` e `LoginCode` não têm filtro de condomínio; `Membership` tem.
- `IgnoreQueryFilters()` só é permitido em `Endpoints/Auth/SessionStart.cs`, que dá a sessão a quem já provou o e-mail (por código ou pelo Google). Um teste de arquitetura falha se aparecer em outro lugar.
- O morador nunca recebe `members:read`. Só o síndico dá os papéis de equipe e de síndico (`RolePermissions.CanGrant`), e ninguém muda o próprio papel.
- Este módulo não emite o token: pede a `ITokenIssuer`, implementado em `Sindico.Api`.

**Arquivos-chave.** `Domain/Role.cs` (papéis e permissões), `Domain/LoginCode.cs` (regras do código), `Endpoints/Auth/*`.
