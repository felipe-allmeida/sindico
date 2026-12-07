# Sindico

Sistema de gestão de condomínio para o síndico, o conselho e os moradores. O nome "Sindico" é provisório.

É a ferramenta de um serviço de sindicatura, não um software de administradora: cada tela existe para cumprir e medir um compromisso do contrato. Boleto, folha e contabilidade continuam com a administradora do prédio, e o sistema nunca movimenta dinheiro.

## O que já funciona

| Etapa | O que entrega | Estado |
|---|---|---|
| 1. Base | Condomínios separados, login por código no e-mail, papéis, unidades, pessoas e vínculo de cada pessoa com a unidade | Pronta |
| 2. Chamados | Chamado do morador com relógio de resposta (4 horas úteis) e percentual cumprido no mês, visível a todos | Pronta |
| 3. Contas | Entradas e saídas do mês, comprovante de cada despesa e os três orçamentos de cada contratação, tudo visível a todos | Pronta |
| 4. Prédio | Obrigações do prédio com vencimento (alvará, laudo, seguro, manutenções), avisos e documentos, tudo visível a todos | Pronta |
| 5. Compromissos | Visita semanal com fotos, pesquisa de satisfação e painel dos compromissos, tudo visível a todos | Pronta |

O sistema registra o que foi pago e recebido; ele não emite boleto nem movimenta dinheiro. As cinco etapas do primeiro corte estão prontas. O que cada uma mede ainda pode mudar depois da conversa com o primeiro prédio.

## Papéis

| Papel | O que faz |
|---|---|
| Morador | Vê a própria unidade, abre chamados e acompanha os seus, lê as contas, os comprovantes e as contratações, os avisos, as obrigações do prédio, os documentos, as visitas e o painel de compromissos. Responde a pesquisa de satisfação. Não vê nome nem e-mail dos vizinhos nem os chamados deles |
| Conselheiro | Lê unidades e pessoas, sem alterar. Abre chamados como morador |
| Equipe do síndico | Cadastra unidades, moradores e conselheiros. Vê e responde todos os chamados. Lança entradas e saídas, anexa comprovantes e registra orçamentos. Cadastra obrigações e marca como feitas, publica avisos e guarda documentos. Registra visitas com fotos, abre e encerra pesquisas e lê os comentários sem ver quem escreveu. Não responde a pesquisa |
| Síndico | Tudo, inclusive dar os papéis de equipe e de síndico e ler o registro de acessos |

## Como rodar na sua máquina

Precisa de .NET 10, Docker e Node com pnpm 10.

1. Suba o banco (Postgres na porta 5434):

   ```
   docker compose up -d
   ```

2. Crie as tabelas:

   ```
   dotnet run --project src/Sindico.Api -- --migrate
   ```

3. Suba a API em http://localhost:5081:

   ```
   dotnet run --project src/Sindico.Api --launch-profile http
   ```

4. Em outro terminal, suba o site em http://localhost:5174:

   ```
   pnpm --dir web install
   pnpm --dir web dev
   ```

Ainda não há tela de cadastro de condomínio. Crie um pela API (só funciona em desenvolvimento):

```
curl -s localhost:5081/condos -H 'Content-Type: application/json' -d '{"condoName":"Predio Teste","managerName":"Seu Nome","managerEmail":"voce@example.test"}'
```

Depois entre no site com esse e-mail. Em desenvolvimento nenhum e-mail é enviado: o código de 6 números aparece no log da API, na linha "E-mail not sent".

## Onde fica cada coisa

| Pasta | O que tem |
|---|---|
| `src/Sindico.Api` | O programa: API, Worker (`--worker`) e migração (`--migrate`) |
| `src/Sindico.Common` | O que todo módulo usa: endpoint, erro, permissão, condomínio, auditoria, calendário |
| `src/Sindico.Persistence` | Banco: `AppDbContext`, filtro do condomínio, migrações |
| `src/Modules` | `Sindico.Identity` (condomínios, pessoas, login), `Sindico.Units` (unidades e vínculos), `Sindico.Tickets` (chamados e prazo de resposta), `Sindico.Finance` (contas, comprovantes e contratações), `Sindico.Building` (obrigações, avisos e documentos), `Sindico.Service` (visitas e pesquisa de satisfação), `Sindico.Audit` (registros) |
| `web` | Site em React |
| `tests` | Testes de unidade, por propriedade, de arquitetura e de integração |
| `docs` | Arquitetura e testes, em português |

As regras do projeto estão em `AGENTS.md`.

## Origem

A base (login, separação por condomínio, registro de alterações, estrutura de testes) veio do Elo, outro produto do mesmo autor.
