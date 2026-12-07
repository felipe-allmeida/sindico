# Arquitetura

Estado em 07/12/2026: etapas 1 a 4 prontas (base, chamados, contas, prédio).

## Como as partes se ligam

```mermaid
flowchart LR
    morador["Morador<br/>celular, navegador"]
    equipe["Síndico, equipe e conselho<br/>navegador"]
    subgraph sindico["Sindico"]
        web["Site<br/>React, Vite, Tailwind"]
        api["API<br/>.NET 10, um arquivo por caso de uso"]
        worker["Worker<br/>mesmo programa, --worker<br/>(sem tarefas ainda)"]
        db[("PostgreSQL 17<br/>dados de todos os condomínios")]
    end
    email["Serviço de e-mail<br/>(a escolher)"]

    morador --> web
    equipe --> web
    web -- "/api" --> api
    api --> db
    worker --> db
    api -. "código de login" .-> email
```

API e Worker são o mesmo programa (`src/Sindico.Api`) em modos diferentes: `--worker` sobe o Worker e `--migrate` só atualiza o banco e sai. Em desenvolvimento o Vite repassa `/api` para a API na porta 5081 e o Postgres sobe pelo `docker-compose.yml`.

## Módulos

```mermaid
flowchart TB
    api["Sindico.Api<br/>liga tudo"]
    identity["Sindico.Identity<br/>condomínios, pessoas, papéis, login<br/>/condos /auth /me /members"]
    units["Sindico.Units<br/>unidades e vínculos<br/>/units /my/units /dashboard"]
    tickets["Sindico.Tickets<br/>chamados e prazo de resposta<br/>/tickets /tickets/summary"]
    finance["Sindico.Finance<br/>contas, comprovantes, contratações<br/>/finance/statement /finance/entries<br/>/finance/procurements /finance/files"]
    building["Sindico.Building<br/>obrigações, avisos, documentos<br/>/building/obligations /building/notices<br/>/building/documents"]
    audit["Sindico.Audit<br/>registro de alterações e de leitura<br/>/audit/access-log"]
    common["Sindico.Common<br/>endpoint, erro, permissões, condomínio"]
    persistence["Sindico.Persistence<br/>AppDbContext, filtro e guarda, migrações"]

    api --> identity & units & tickets & finance & building & audit
    identity & units & tickets & finance & building & audit --> common & persistence
    persistence --> common
```

Um módulo não referencia outro. O vínculo guarda o id da pessoa, não a pessoa. Quando um módulo precisa perguntar algo a outro, usa uma interface declarada em `Sindico.Common` e implementada no módulo dono do dado: `IMemberDirectory` (a pessoa pertence a este condomínio?) é implementada no Identity e usada no Units; `IAccessLog` é implementada no Audit.

## Separação por condomínio

- Toda entidade de condomínio implementa `ITenantOwned`.
- Na leitura, um filtro automático devolve só as linhas do condomínio da sessão. Sem condomínio, nenhuma linha.
- Na gravação, a guarda carimba o condomínio em linha nova e recusa gravar linha de outro.
- O filtro só é desligado no login, para descobrir a quais condomínios o e-mail pertence.

## Login e papéis

- Login por código de 6 números enviado ao e-mail, válido por 10 minutos, de uso único, travado após 5 erros.
- A sessão é um token JWT com o condomínio, o papel e as permissões (`recurso:ação`).
- Papéis: morador, conselheiro, equipe do síndico e síndico. A tabela de quem pode o quê está em `Sindico.Identity/Domain/Role.cs`.

## Dados das etapas 1 a 4

| Tabela | O que guarda |
|---|---|
| `condos` | O condomínio |
| `users` | A pessoa (e-mail único, pode estar em mais de um condomínio) |
| `memberships` | O papel da pessoa em um condomínio |
| `login_codes` | Códigos de login (só o hash) |
| `units` | Unidade: bloco e número, únicos no condomínio |
| `occupancies` | Vínculo pessoa–unidade: proprietário, inquilino ou morador |
| `tickets` | Chamado: assunto, categoria, situação, quem abriu, prazo de resposta e hora da primeira resposta |
| `ticket_messages` | Mensagens do chamado, de quem abriu e da equipe |
| `ledger_entries` | Lançamento: data, descrição, categoria, valor em centavos, fornecedor, comprovante e, se cancelado, o motivo |
| `procurements` | Contratação: título, situação, orçamento escolhido e justificativa |
| `quotes` | Orçamento de um fornecedor para uma contratação |
| `finance_files` | Nome, tipo e tamanho de cada arquivo enviado; os bytes ficam na guarda de arquivos |
| `obligations` | Obrigação do prédio: título, categoria, vencimento, repetição em meses e, se encerrada, quando e por quê |
| `obligation_completions` | Cada vez em que uma obrigação foi feita: o dia, o vencimento que ela cumpriu, observação e documento de comprovação |
| `notices` | Aviso: título, texto, quem publicou, quando e, se retirado, quando |
| `documents` | Documento do prédio: título, categoria, nome, tipo e tamanho do arquivo e, se removido, quando |
| `change_log`, `access_log` | Quem alterou o quê e quem leu dado sensível |

## Prazo de resposta dos chamados

- A meta é responder em 4 horas úteis. Hora útil: segunda a sexta, das 8h às 18h, no horário de Brasília. Feriado ainda conta como dia útil.
- O prazo (`ResponseDueAt`) é calculado uma vez, na abertura, por `BusinessClock` em `Sindico.Common`, com a hora do servidor. Ninguém edita.
- A primeira mensagem da equipe marca `FirstResponseAt`, também uma vez só. Mensagem da equipe é a de quem tem `tickets:handle` e não abriu o chamado: quem é da equipe e abre um chamado não responde a si mesmo.
- Cada chamado fica em um de quatro estados: correndo, atrasado sem resposta, respondido no prazo, respondido com atraso.
- O percentual do mês é respondidos no prazo dividido por todos os que já foram julgados (no prazo, com atraso e atrasados sem resposta), arredondado para baixo. Chamado ainda dentro do prazo não entra na conta. Sem nenhum julgado, não há percentual.
- `/tickets/summary` é aberto a toda pessoa do condomínio: o número é o compromisso do serviço e o morador precisa poder conferir. Devolve só contagens.
- Morador e conselheiro veem só os próprios chamados; o de outra pessoa responde 404.

## Contas abertas

- O sistema registra o que entrou e o que saiu. Ele não emite boleto, não paga e não movimenta dinheiro: isso segue com a administradora e o banco.
- Valores são centavos inteiros. A categoria diz se o lançamento é entrada ou saída.
- Um lançamento não é editado nem apagado. O errado é cancelado com motivo, continua na lista e sai dos totais.
- O compromisso medido é o percentual de despesas do mês com comprovante, arredondado para baixo. Mês sem despesa não tem percentual.
- Contratação: a regra é três orçamentos. Decidir com menos de três, ou escolher um que não é o mais barato, exige justificativa escrita, que todos leem. A decisão é final e fecha a contratação para novos orçamentos.
- Todo papel lê contas, comprovantes e contratações (`finance:read`). Só equipe e síndico alteram (`finance:write`).

## Obrigações, avisos e documentos

- Uma obrigação tem vencimento e repetição: uma vez só, ou a cada 1, 2, 3, 6, 12, 24, 36 ou 60 meses.
- A situação é calculada na hora da leitura, com o dia de hoje no horário de Brasília: vencida (o vencimento passou), a vencer (faltam até 30 dias), em dia, ou encerrada. Ninguém grava a situação.
- Marcar como feita registra o dia, a observação e, se houver, o documento de comprovação. O dia não pode ser futuro. O próximo vencimento é o dia em que foi feita mais a repetição; a que acontece uma vez só é encerrada. O registro guarda o vencimento que cumpriu, e daí sai "no prazo" ou "com atraso".
- Obrigação não é apagada. A que deixa de valer é encerrada com motivo, que todos leem.
- Aviso não é editado depois de publicado, só retirado. A hora da publicação é a do servidor. O retirado some da lista e continua no banco.
- Documento removido some da lista e o arquivo deixa de ser baixado; a linha continua no banco.
- O comprovante de uma obrigação é um documento do prédio (categoria alvarás e laudos), então também aparece na tela de documentos.
- Todo papel lê obrigações, avisos e documentos (`building:read`). Só equipe e síndico alteram (`building:write`).
- Não há envio de e-mail nem de mensagem: o aviso e o vencimento aparecem no site, na tela inicial.

## Guarda de arquivos

- `IFileStore` (em `Sindico.Common`) guarda os bytes; as tabelas `finance_files` e `documents` guardam o que cada arquivo é. A chave é `<condomínio>/<arquivo>`. As regras comuns (tipos aceitos, tamanho, nome limpo, chave) ficam em `FileRules`, em `Sindico.Common`.
- Hoje a guarda é uma pasta do disco (`DiskFileStore`), configurada em `Files:Root`. Em desenvolvimento, sem configuração, usa `src/Sindico.Api/var/files`, fora do git. Fora de desenvolvimento a API não sobe sem `Files:Root`. Para produção, a pasta precisa de cópia de segurança, ou troca-se a implementação por um serviço de armazenamento.
- Só PDF, JPEG, PNG e WebP, até 10 MB. O tipo é reconhecido pelos primeiros bytes do arquivo, não pelo que o navegador declara, e o download manda `X-Content-Type-Options: nosniff`.
- O download exige login e a permissão de leitura do módulo (`finance:read` ou `building:read`), e a linha do arquivo passa pelo filtro do condomínio: um prédio não lê arquivo de outro, nem vincula arquivo de outro a um lançamento.

## Próxima etapa

5. Visita semanal, pesquisa de satisfação e painel dos compromissos.

Fora do primeiro corte: boletos e cobrança, reserva de áreas, portaria, WhatsApp integrado e IA.

## Decisões em aberto

- Serviço de e-mail de produção (hoje o código só aparece no log, em desenvolvimento).
- Onde hospedar.
- Como o morador abre chamado sem e-mail cadastrado (link do prédio, WhatsApp).
- Se aviso novo e obrigação perto de vencer devem gerar e-mail (depende do serviço de e-mail).
