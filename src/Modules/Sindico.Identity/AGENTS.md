# Sindico.Identity

**Propósito.** Condomínios, pessoas, vínculo de cada pessoa com um condomínio (papel) e login por código, Google, senha, link de acesso, Apple e Facebook.

**Limites.**
- O condomínio é o inquilino. `Condo`, `User`, `LoginCode` e `AccessLink` não têm filtro de condomínio; `Membership` tem. O link de acesso é aberto antes de haver sessão e é achado só pelo token.
- `IgnoreQueryFilters()` só é permitido em `Endpoints/Auth/SessionStart.cs`, que dá a sessão a quem já provou o e-mail (por código, Google, senha, link de acesso, Apple ou Facebook) e lista os condomínios da própria pessoa (para escolher na entrada, em `/me` e na troca), e nas duas exceções abaixo (`PhoneDirectory` e `MembershipSpread`). Um teste de arquitetura falha se aparecer em outro lugar.
- O link de acesso (`Domain/AccessLink.cs`) vale 7 dias e uma vez, e um novo revoga os anteriores; só o SHA-256 do token é guardado. Só gera o link de uma pessoa quem pode dar o papel dela (`RolePermissions.CanGrant`); ninguém gera o próprio, e-mail de administrador nunca recebe link, nem quem também é de outro condomínio, porque a senha abriria o outro também. `Infrastructure/MembershipSpread.cs` é a exceção ao filtro que sabe disso: diz só se uma pessoa deste condomínio também é de outro, nunca de qual, para recusar o link dela. Usar o link cria ou troca a senha e zera as tentativas erradas do e-mail; o link só é gasto quando a sessão sai (`auth.condo_required` e senha fora da regra não o gastam). Link vencido, usado, revogado ou desconhecido recebe o mesmo `auth.invalid_link`.
- A sessão de administrador (sem condomínio) só sai por Google e por código do e-mail: senha, link de acesso, Apple e Facebook chamam `SessionStart` com `allowAdmin: false`, e o administrador entra como qualquer membro.
- Quem está em mais de um condomínio escolhe na entrada: a API responde `auth.condo_required` com a lista em `condos`, e o site manda a mesma prova de novo com `condoId`. O código do e-mail só é gasto quando a entrada termina. Depois, `POST /auth/switch-condo` troca a sessão de condomínio sem estender o prazo dela.
- O celular fica em `Membership` (por prédio), não em `User`: o síndico de um prédio não muda o número com que a pessoa fala em outro. `Infrastructure/PhoneDirectory.cs` acha a pessoa pelo celular em todos os prédios e é uma exceção ao filtro, porque a conversa começa antes de haver prédio escolhido.
- O morador nunca recebe `members:read`. Só o síndico dá os papéis de equipe e de síndico (`RolePermissions.CanGrant`), e ninguém muda o próprio papel.
- Este módulo não emite o token: pede a `ITokenIssuer`, implementado em `Sindico.Api`.

**Arquivos-chave.** `Domain/Role.cs` (papéis e permissões), `Domain/LoginCode.cs` (regras do código), `Domain/Phone.cs` (como o celular é guardado e comparado), `Endpoints/Auth/*`, `Endpoints/Admin/SimulateChat` (simulador de conversa, só do administrador).
