# Sindico.Identity

**Propósito.** Condomínios, pessoas, vínculo de cada pessoa com um condomínio (papel) e login por código no e-mail.

**Limites.**
- O condomínio é o inquilino. `Condo`, `User` e `LoginCode` não têm filtro de condomínio; `Membership` tem.
- `IgnoreQueryFilters()` só é permitido em `Endpoints/Auth/SessionStart.cs`, que dá a sessão a quem já provou o e-mail (por código ou pelo Google) e lista os condomínios da própria pessoa (para escolher na entrada, em `/me` e na troca). Um teste de arquitetura falha se aparecer em outro lugar.
- Quem está em mais de um condomínio escolhe na entrada: a API responde `auth.condo_required` com a lista em `condos`, e o site manda a mesma prova de novo com `condoId`. O código do e-mail só é gasto quando a entrada termina. Depois, `POST /auth/switch-condo` troca a sessão de condomínio sem estender o prazo dela.
- Na entrada a pessoa pode lembrar o aparelho por 30 dias (`Domain/RememberedDevice.cs`, que pertence ao prédio da sessão e guarda só o hash do token de renovação). `POST /auth/renew` troca o token por uma sessão nova sem código: fixa o prédio do pedido no `TenantContext` antes de ler, de modo que o filtro fica ligado e o token só acha o aparelho no prédio em que foi emitido, e tem o mesmo freio por endereço das outras entradas (`RenewSession.PerAddress`). Quem remove a pessoa do prédio ou troca o e-mail dela chama `Infrastructure/RememberedDevices.EndAllOfAsync`; a troca de e-mail também barra a renovação nos outros prédios, porque o aparelho guarda o e-mail que entrou.
- O celular fica em `Membership` (por prédio), não em `User`: o síndico de um prédio não muda o número com que a pessoa fala em outro. `Infrastructure/PhoneDirectory.cs` acha a pessoa pelo celular em todos os prédios e é a outra exceção ao filtro, porque a conversa começa antes de haver prédio escolhido.
- O morador nunca recebe `members:read`. Só o síndico dá os papéis de equipe e de síndico (`RolePermissions.CanGrant`), e ninguém muda o próprio papel.
- Este módulo não emite o token: pede a `ITokenIssuer`, implementado em `Sindico.Api`.

**Arquivos-chave.** `Domain/Role.cs` (papéis e permissões), `Domain/LoginCode.cs` (regras do código), `Domain/Phone.cs` (como o celular é guardado e comparado), `Endpoints/Auth/*`, `Endpoints/Admin/SimulateChat` (simulador de conversa, só do administrador).
