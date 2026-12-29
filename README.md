# Pampa Devs - Gestão Inteligente

Sistema de gestão de condomínio. O site é para o síndico, a equipe, o conselho e o administrador do serviço; o morador usa o WhatsApp, onde uma assistente abre chamados, responde perguntas sobre o prédio e entrega avisos. É um produto da Pampa Devs, vendido como **Para Síndico** (empresas de síndico profissional) e **Para Condomínio** (o condomínio que contrata a ferramenta para o próprio prédio). `Sindico` é o nome interno: continua no código, no banco, no repositório e nos recursos do Azure.

É a ferramenta de um serviço de sindicatura, não um software de administradora: cada tela existe para cumprir e medir um compromisso do contrato. Boleto, folha e contabilidade continuam com a administradora do prédio, e o sistema nunca movimenta dinheiro.

## O que já funciona

| Etapa | O que entrega | Estado |
|---|---|---|
| 1. Base | Condomínios separados, login por código no e-mail, papéis, unidades, pessoas e vínculo de cada pessoa com a unidade | Pronta |
| 2. Chamados | Chamado do morador com relógio de resposta (4 horas úteis) e percentual cumprido no mês, visível a todos | Pronta |
| 3. Contas | Entradas e saídas do mês, comprovante de cada despesa e os três orçamentos de cada contratação, tudo visível a todos | Pronta |
| 4. Prédio | Obrigações do prédio com vencimento (alvará, laudo, seguro, manutenções), avisos e documentos, tudo visível a todos | Pronta |
| 5. Compromissos | Visita semanal com fotos, pesquisa de satisfação e painel dos compromissos, tudo visível a todos | Pronta |
| 6. Áreas e reservas | Áreas comuns com fotos e regras, informações do prédio (assuntos padrão e próprios) e reserva de área com aprovação e agenda | Pronta |

Além das etapas, cada prédio tem um contrato montado pelo síndico (compromissos que o sistema mede, ligados ou não e com seus números, mais compromissos escritos que ele marca mês a mês) e um relatório do mês, para imprimir, com cada compromisso e se foi cumprido. No piloto, contratações, visitas e pesquisa estão desligadas no site (`web/src/app/features.ts`); o motivo e como religar estão em [docs/arquitetura.md](docs/arquitetura.md). Dá para entrar com e-mail e senha, com a conta Google, Apple ou Facebook do e-mail cadastrado ou com código por e-mail; o que aparece em cada ambiente depende das chaves configuradas (o código e o link para criar a senha pedem o Resend). O extrato da administradora entra por arquivo, com o resumo do mês, os apontamentos do que foge do normal e o painel de saldo, fundos e inadimplência; unidades e pessoas entram por planilha ou PDF; e a equipe abre enquetes, votadas no site e pelo WhatsApp. Quem tem o celular cadastrado fala com o prédio pelo WhatsApp: abre chamado, vê os próprios chamados, lê os avisos e pergunta sobre o prédio com as próprias palavras, lidas por um modelo de IA (sem a chave do modelo, por um menu numerado); a equipe lê o histórico em Conversas, e quem pediu recebe ali o retorno de chamado e de reserva; o administrador testa a conversa num simulador, sem depender da Meta. O prédio pode ter partes (residencial, comercial, estacionamento) com contas separadas, e existe a visão de administrador do serviço, acima de todos os prédios.

O sistema registra o que foi pago e recebido; ele não emite boleto nem movimenta dinheiro. As seis etapas do primeiro corte estão prontas. O que cada uma mede ainda pode mudar depois da conversa com o primeiro prédio.

## Documentação

| Documento | O que tem |
|---|---|
| [docs/arquitetura.md](docs/arquitetura.md) | Como o sistema é hoje e para onde vai: WhatsApp para o morador, login sem código, Azure, ordem de construção |
| [docs/roadmap.md](docs/roadmap.md) | O que falta para vender como software, em marcos e na ordem combinada |
| [docs/custos.md](docs/custos.md) | Estimativa de custo mensal de Azure, WhatsApp e modelo de IA |
| [docs/concorrentes.md](docs/concorrentes.md) | O que o painel da administradora oferece e o que isso muda para nós |
| [docs/deploy-azure.md](docs/deploy-azure.md) | Como o painel roda em produção no Azure: scripts, domínio, segredos, cópia de segurança e problemas comuns |
| [docs/frontend_architecture.md](docs/frontend_architecture.md) | Organização das pastas do site e regras de cada camada |
| [docs/exemplos-extrato/LEIA-ME.md](docs/exemplos-extrato/LEIA-ME.md) | Os formatos de extrato da administradora que a importação lê |
| [docs/testes.md](docs/testes.md) | Como os testes estão organizados e como rodar |
| [AGENTS.md](AGENTS.md) | Regras do projeto e vocabulário |

Fora do repositório, em artefatos:

- [Arquitetura, fluxos e funcionalidades feitas e faltando](https://claude.ai/artifact/UuWoZZwgNcdUPwWvGqyYAu)
- [Protótipos de interface](https://claude.ai/artifact/8FqdVaqXFG2n2nAisRUW2b)
- [Mapa de dados públicos, plano de negócios e custo de infraestrutura](https://claude.ai/artifact/FF2SS1aNbcSK7ESUop8Knj)
- [Plano de negócios síndico de experiência](https://claude.ai/artifact/WVdudEcwxpyK36J2XM3Nuh)

## Papéis

| Papel | O que faz |
|---|---|
| Morador | Vê a própria unidade, abre chamados e acompanha os seus, reserva áreas comuns e cancela as suas reservas, lê as contas, os comprovantes e as contratações, os avisos, as obrigações do prédio, os documentos, as visitas e o painel de compromissos. Responde a pesquisa de satisfação. Não vê nome nem e-mail dos vizinhos nem os chamados deles |
| Conselheiro | Lê unidades e pessoas, sem alterar. Abre chamados como morador |
| Equipe do síndico | Cadastra unidades, moradores e conselheiros. Vê e responde todos os chamados. Lança entradas e saídas, anexa comprovantes e registra orçamentos. Cadastra obrigações e marca como feitas, publica avisos e guarda documentos. Cadastra as áreas comuns e as informações do prédio, e confirma, recusa ou cancela reservas. Lê o histórico das conversas do WhatsApp. Registra visitas com fotos, abre e encerra pesquisas e lê os comentários sem ver quem escreveu. Não responde a pesquisa |
| Síndico | Tudo, inclusive dar os papéis de equipe e de síndico e ler o registro de acessos |

## Como rodar na sua máquina

Precisa de .NET 11, Docker e Node com pnpm 10.

1. Suba o banco (SQL Server na porta 1434):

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

4. Em outro terminal, suba o site em http://localhost:5173:

   ```
   pnpm --dir web install
   pnpm --dir web dev
   ```

Para criar um prédio, entre no site como administrador (`admin@exemplo.test` em desenvolvimento) e use "Novo prédio". Também dá para criar pela API, só em desenvolvimento:

```
curl -s localhost:5081/condos -H 'Content-Type: application/json' -d '{"condoName":"Predio Teste","managerName":"Seu Nome","managerEmail":"voce@example.test"}'
```

Depois entre no site com esse e-mail. Em desenvolvimento nenhum e-mail é enviado: o código de 6 números aparece no log da API, na linha "E-mail not sent".

## Onde fica cada coisa

| Pasta | O que tem |
|---|---|
| `src/Sindico.Api` | O programa: API, Worker (`--worker`) e migração (`--migrate`) |
| `src/Sindico.Common` | O que todo módulo usa: endpoint, erro, permissão, condomínio, auditoria, calendário |
| `src/Sindico.Common.Infrastructure` | Integrações com serviços de fora: envio de e-mail (`Email/`) e guarda de arquivos (`Storage/`) |
| `src/Sindico.Persistence` | Banco: `AppDbContext`, filtro do condomínio, migrações |
| `src/Modules` | `Sindico.Identity` (condomínios, pessoas, login), `Sindico.Units` (unidades e vínculos), `Sindico.Tickets` (chamados e prazo de resposta), `Sindico.Finance` (contas, comprovantes e contratações), `Sindico.Building` (obrigações, avisos, documentos, áreas comuns, informações do prédio e reservas), `Sindico.Service` (visitas e pesquisa de satisfação), `Sindico.Conversation` (conversa pelo WhatsApp), `Sindico.Audit` (registros) |
| `web` | Site em React |
| `tests` | Testes de unidade, por propriedade, de arquitetura e de integração |
| `deploy` | Scripts que criam e atualizam a produção no Azure (`deploy/azure`) |
| `docs` | Arquitetura, roadmap, custos, testes e produção no Azure, em português |

As regras do projeto estão em `AGENTS.md`.

## Origem

A base (login, separação por condomínio, registro de alterações, estrutura de testes) veio do Elo, outro produto do mesmo autor.
