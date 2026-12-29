# Arquitetura

Estado em 17/12/2026: as seis etapas do primeiro corte estão prontas (base, chamados, contas, prédio, compromissos, áreas e reservas), mais as partes do prédio, a visão de administrador, a conversa pelo WhatsApp, as enquetes e a importação do extrato e do cadastro. Roda em produção no Azure ([deploy-azure.md](deploy-azure.md)).

Este documento tem duas metades. A primeira descreve o que existe no código hoje. A segunda, a partir de "Para onde vai", descreve o que foi decidido e ainda não foi construído.

## Como as partes se ligam

```mermaid
flowchart LR
    morador["Morador<br/>celular, navegador"]
    equipe["Síndico, equipe e conselho<br/>navegador"]
    subgraph sindico["Gestão Inteligente"]
        web["Site<br/>React, Vite, Material UI"]
        api["API<br/>.NET 11, um arquivo por caso de uso"]
        worker["Worker<br/>mesmo programa, --worker<br/>filas de tarefas e limpeza de arquivos"]
        db[("SQL Server<br/>dados de todos os condomínios")]
    end
    email["E-mail<br/>Resend"]

    morador --> web
    equipe --> web
    web -- "/api" --> api
    api --> db
    worker --> db
    api -. "código de login e link da senha" .-> email
```

API e Worker são o mesmo programa (`src/Sindico.Api`) em modos diferentes: `--worker` sobe o Worker e `--migrate` só atualiza o banco e sai. Em desenvolvimento o Vite repassa `/api` para a API na porta 5081 e o SQL Server sobe pelo `docker-compose.yml`.

## Tarefas em segundo plano

- O que uma ação manda fazer depois (enviar um aviso pelo WhatsApp, avisar de uma enquete aberta, contar a quem pediu o que a equipe fez num chamado ou numa reserva, ler o texto de um documento) vira uma linha de `queued_jobs`, gravada na mesma transação da ação: `IJobQueue.Enqueue` (em `Sindico.Common.Jobs`) só junta a tarefa ao que a ação vai salvar. Se a ação falha, a tarefa some com ela; se o servidor para logo depois, a tarefa continua na tabela.
- Cada tipo de tarefa tem quem a faça (`IJobHandler<T>`, registrado com `AddJob` no `<Módulo>Module.cs` do módulo que a faz). O `JobRunner` (em `Sindico.Persistence/Jobs`) tem uma fila por tipo: olha a tabela ao subir, o que retoma o que ficou pendente, quando uma tarefa é salva no mesmo processo e a cada 5 segundos (`Jobs:PollInterval`).
- Antes de fazer uma tarefa, o executor a reserva por 15 minutos (`Jobs:Lease`); de dois executores que leiam a mesma tarefa, só o primeiro fica com ela. A tarefa que falha espera 30 segundos, depois o dobro a cada falha, até 1 hora, e é abandonada depois de 8 tentativas, com o tipo do último erro em `last_error`. O servidor que para no meio devolve a tarefa para ser feita logo que um executor subir, sem a espera de uma falha; a tentativa conta mesmo assim, para que uma tarefa que derruba o servidor seja abandonada no fim.
- Nada sai duas vezes para a mesma pessoa. Quem envia grava a pessoa antes de enviar: o aviso em `chat_notice_deliveries` (apagadas quando o envio termina, ficando só as contagens), a enquete e o retorno de chamado e de reserva em `queued_job_deliveries` (por `ISendOnce`). Uma tarefa retomada pula quem já foi gravado; se o servidor parou entre a gravação e o envio, essa pessoa fica sem a mensagem na hora, mas o aviso continua no site e na conversa. A leitura de documento não lê de novo o documento já lido.
- O Worker (`--worker`) sempre faz as tarefas. A API também faz, a menos que `Jobs:RunInApi` seja `false`, o que se usa onde um Worker roda ao lado dela; onde só a API roda, como hoje no Azure App Service, ela continua fazendo. Os dois podem rodar juntos.
- Achar as tarefas que venceram é a única leitura do executor sem condomínio, e lê só o id e o condomínio de cada tarefa; cada uma é reservada e feita num escopo com o condomínio dela.
- A reserva não é renovada. Uma tarefa que passa de 15 minutos (um documento longo escaneado, um aviso para muitos celulares) pode ser pega por um segundo executor; o aviso e os retornos continuam sem sair duas vezes (o aviso cujas contagens já foram gravadas não é enviado de novo), mas o documento pode ser lido duas vezes.
- A leitura de documento que falha (o transcritor fora do ar, por exemplo) não volta sozinha: o documento fica `Failed` na hora, como antes, e a equipe pede de novo por `PUT /building/documents/{id}/answers`. A espera crescente vale para a falha da tarefa em si, como o banco fora do ar.
- Uma tarefa pode ser agendada para uma hora: `Enqueue(job, notBefore)` grava `next_attempt_at` com essa hora, e o executor só a pega depois dela. Uma hora já passada vale como agora. É assim que saem os lembretes de prazo das obrigações, sem uma varredura diária que leia todos os prédios.
- Uma tarefa nova usa a mesma fila: um registro `IJob` com um `Kind` próprio, um `IJobHandler` e `ISendOnce` para cada destinatário.

## Módulos

```mermaid
flowchart TB
    api["Sindico.Api<br/>liga tudo"]
    identity["Sindico.Identity<br/>condomínios, pessoas, papéis, login<br/>/condos /auth /me /members"]
    units["Sindico.Units<br/>unidades e vínculos<br/>/units /my/units /dashboard"]
    tickets["Sindico.Tickets<br/>chamados e prazo de resposta<br/>/tickets /tickets/summary"]
    finance["Sindico.Finance<br/>contas, comprovantes, contratações<br/>/finance/statement /finance/entries<br/>/finance/procurements /finance/files"]
    building["Sindico.Building<br/>obrigações, avisos, documentos,<br/>áreas comuns, informações, reservas e enquetes<br/>/building/obligations /building/notices<br/>/building/documents /building/areas<br/>/building/info /building/reservations<br/>/building/polls /building/profile<br/>/building/onboarding"]
    service["Sindico.Service<br/>visitas, pesquisa de satisfação,<br/>contrato e compromissos do serviço<br/>/service/visits /service/surveys"]
    conversation["Sindico.Conversation<br/>conversa pelo WhatsApp e histórico<br/>/webhooks/meta /conversations /admin/chat"]
    audit["Sindico.Audit<br/>registro de alterações e de leitura<br/>/audit/changes, /audit/access-log"]
    common["Sindico.Common<br/>endpoint, erro, permissões, condomínio"]
    infrastructure["Sindico.Common.Infrastructure<br/>e-mail e guarda de arquivos"]
    persistence["Sindico.Persistence<br/>AppDbContext, filtro e guarda, migrações"]

    api --> identity & units & tickets & finance & building & service & conversation & audit
    identity & units & tickets & finance & building & service & conversation & audit --> common & persistence
    api --> infrastructure
    persistence --> common
    infrastructure --> common
```

Um módulo não referencia outro. Cada um registra os próprios serviços em `<Módulo>Module.cs`, na raiz do módulo (`AddIdentityModule`, `AddUnitsModule`...), e `Sindico.Api/Startup/Core.cs` só chama os oito. A ordem das chamadas é a ordem em que os módulos são avisados quando uma pessoa sai do prédio (`IMembershipObserver`). O vínculo guarda o id da pessoa, não a pessoa. Quando um módulo precisa perguntar algo a outro, usa uma interface declarada em `Sindico.Common` e implementada no módulo dono do dado: `IMemberDirectory` (a pessoa pertence a este condomínio? como se chama quem aparece nos registros? que papel tem hoje?) é implementada no Identity e usada no Units e no Audit; `IAccessLog` é implementada no Audit.

## Separação por condomínio

- Toda entidade de condomínio implementa `ITenantOwned`.
- Na leitura, um filtro automático devolve só as linhas do condomínio da sessão. Sem condomínio, nenhuma linha.
- Na gravação, a guarda carimba o condomínio em linha nova e recusa gravar linha de outro.
- O filtro só é desligado nos lugares da regra 2 do [AGENTS.md](../AGENTS.md), conferidos por teste de arquitetura: no início da sessão, no início de uma conversa, nas contagens do administrador, na busca das tarefas que venceram e na pergunta "esta pessoa está em outro condomínio?".

## Login e papéis

- E-mail: todo e-mail que entra (cadastro do prédio, pessoa adicionada, planilha de moradores, toda forma de entrar e o pedido do link) e a lista `Admin:Emails` passam por `EmailAddress.Normalize` (`Sindico.Identity/Domain/Entities.cs`), que dobra as formas de compatibilidade do Unicode (NFKC: `ａdmin@x.test` vira `admin@x.test`), tira os espaços das pontas e passa para minúsculas; letra acentuada continua como é. Texto com mais de 1024 caracteres é recusado antes da dobra. E-mail confirmado por Google, Apple ou Facebook que a dobra mudaria é recusado. Quem é administrador, e o e-mail que vai no token de administrador, sai sempre do e-mail guardado da pessoa, nunca do digitado, e só quando esse e-mail guardado já está dobrado: uma linha antiga com um parecido de administrador não dá a sessão de administrador.
- Login por código de 6 números enviado ao e-mail (`POST /auth/request-code`), válido por 10 minutos, de uso único, travado após 5 erros. Cada e-mail pede no máximo 5 códigos em 15 minutos, cadastrado ou não; passou disso, a resposta é 429 e diz para esperar. Além disso, cada pessoa recebe no máximo 10 códigos por hora, contados no banco pelo e-mail guardado (vale depois de reiniciar o servidor); passou disso, a resposta é a mesma e nada é enviado. Se quem pediu sai no meio do envio, o código novo fica, e o anterior deixa de valer, porque a conferência é sempre contra o mais novo. O código é guardado antes do envio. Envio que falha responde o mesmo e apaga o código; o registro do servidor guarda só o tipo da falha, sem endereço, texto ou código.
- Login com Google (`POST /auth/google`): o botão do Google devolve um comprovante (ID token) à página, e a API confere com a biblioteca do Google a assinatura, a validade e se ele foi emitido para o nosso Client ID (`Google:ClientId`). Só vale e-mail confirmado pelo Google. Não há senha nem segredo do Google guardado no sistema.
- Login com Apple (`POST /auth/apple`): a janela da Apple devolve um ID token, e a API confere a assinatura com as chaves que a Apple publica, o emissor, a validade e se ele foi emitido para o nosso Services ID (`Apple:ClientId`). Só vale e-mail confirmado pela Apple; o e-mail escondido (`@privaterelay.appleid.com`) é recusado com a orientação de parar de usar Entrar com a Apple neste app nos ajustes do ID Apple e entrar de novo (a Apple guarda a escolha de esconder o e-mail por app), ou de entrar de outra forma. Não há chave privada da Apple no sistema.
- Login com Facebook (`POST /auth/facebook`): a janela do Facebook devolve um token de acesso, e a API pergunta ao Facebook (`debug_token`, com `Facebook:AppId` e `Facebook:AppSecret`) se ele vale e foi emitido para o nosso app, e depois lê o e-mail da conta. Conta sem e-mail é recusada. O segredo do app só vai nessa consulta e nunca aparece no registro nem no site.
- Login com senha (`POST /auth/password`): a senha tem de 8 a 128 caracteres, sem regra de composição, e é guardada como digitada (nunca aparada), só o hash, em `password_credentials`. Uma por pessoa, a mesma em todos os prédios dela. E-mail desconhecido, pessoa sem senha, senha errada e e-mail bloqueado recebem a mesma resposta ("E-mail ou senha incorretos.").
- Bloqueio (`password_locks`): 5 senhas erradas seguidas bloqueiam o e-mail por 15 minutos, até para a senha certa; a certa zera a contagem. A contagem é por e-mail, cadastrado ou não, para a resposta não revelar quem tem conta. Cada tentativa é contada antes de a senha ser conferida, com a linha do e-mail criada se faltar e presa até gravar: tentativas mandadas ao mesmo tempo esperam a vez, nenhuma se perde e no máximo 5 são conferidas. A pessoa e a senha são lidas numa consulta só, e um hash é conferido exista o e-mail ou não. A senha atual errada em Minha conta conta no mesmo bloqueio.
- Criar ou trocar a senha: em Minha conta (`PUT /me/password`, que pede a senha atual quando já existe uma) ou pelo link no e-mail. Na entrada, "Criar ou trocar a senha" pede o e-mail (`POST /auth/password-link`) e responde sempre o mesmo, exista o e-mail ou não. Só recebe quem é de algum prédio; e-mail de administrador nunca recebe. O link e o código vão sempre para o e-mail guardado da pessoa, nunca para o digitado: o banco compara e-mails sem olhar a largura das letras, e uma linha antiga guardada em outra forma ainda seria achada. O link (`access_links`) vale 1 hora e uma vez, um novo revoga os anteriores, cada pessoa recebe no máximo 3 por hora e só o SHA-256 do token é guardado. O link é reservado antes do envio, com a linha da pessoa presa enquanto os links dela são contados (pedidos ao mesmo tempo esperam a vez e não passam do limite juntos); quando o provedor aceita o e-mail, os anteriores não usados são revogados, e envio que falha apaga a reserva, deixa o link anterior valendo e não gasta vaga. Usar o link gasta-o numa atualização condicional, na mesma transação que grava a senha: de vários usos ao mesmo tempo, só um abre a sessão. O endereço é `{Site:BaseUrl}access#<token>`: o token vai depois do `#`, que não chega ao registro do servidor. A tela `/access` mostra o e-mail, pede a senha duas vezes e abre a sessão, com a escolha do prédio para quem é de mais de um. Usar o link zera o bloqueio do e-mail.
- Freio por endereço: cada entrada sem sessão conta os pedidos de cada endereço em 15 minutos (senha, Apple, Facebook e link do e-mail, 30 cada; pedido do link da senha, 20) e responde 429 acima disso. É a mesma peça das outras entradas (`AttemptLimiter`), e vale além do bloqueio por e-mail.
- Quando o síndico corrige o e-mail de uma pessoa, a senha que ela tinha e os links ainda não usados deixam de valer (`PasswordDepartures`): quem ficou com o e-mail antigo não entra mais. A senha nova sai pelo link, mandado ao e-mail novo, ou em Minha conta depois de entrar com o e-mail novo; uma sessão aberta antes da troca não cria senha.
- Todos os caminhos terminam no mesmo lugar (`Endpoints/Auth/SessionStart.cs`): só entra e-mail cadastrado em um prédio ou na lista de administradores. Ninguém é criado por entrar: uma conta Google, Apple ou Facebook desconhecida não cria ninguém.
- A sessão de administrador (sem prédio) só sai pelo código no e-mail e pelo Google. Senha, link por e-mail, Apple e Facebook nunca dão essa sessão: o administrador que entra por eles recebe só a sessão de um prédio do qual seja membro, como qualquer pessoa.
- Quem está em mais de um condomínio escolhe em qual entrar logo depois de provar o e-mail (por qualquer caminho), e troca depois pelo nome do condomínio no topo do menu ou em Minha conta (`POST /auth/switch-condo`). A sessão nova traz o papel da pessoa naquele condomínio e termina na mesma hora da anterior.
- O site pergunta à API quais entradas existem (`GET /auth/options`). Sem Client ID o botão do Google não aparece, e o mesmo vale para Apple e Facebook; sem serviço de e-mail configurado, a entrada por código fica desligada. "Criar ou trocar a senha" segue `passwordLink`, que pede o e-mail e também um `Site:BaseUrl` absoluto (http ou https); sem um dos dois, aparece desligado.
- O e-mail sai pelo Resend (`ResendEmailSender`, em `Sindico.Common.Infrastructure/Email`) quando a chave e o remetente estão configurados. Quem escolhe é `EmailRegistration.AddEmail`, na mesma pasta: trocar de provedor é escrever outro `IEmailSender` ali e mudar esse método, sem tocar nos módulos. Sem eles, em desenvolvimento o e-mail só vai para o registro do servidor; fora dele, nada é enviado e as entradas que dependem de e-mail ficam desligadas.
- Variáveis de ambiente do servidor para o login (nenhuma fica no repositório):

  | Variável | Para quê |
  |---|---|
  | `Resend__ApiKey` | Chave da conta no Resend. Segredo |
  | `Resend__From` | Remetente, por exemplo `Pampa Devs - Gestão Inteligente <no-reply@dominio>`, com o domínio verificado no Resend (SPF e DKIM) |
  | `Site__BaseUrl` | Endereço absoluto do painel, com a barra no fim, por exemplo `https://dominio/app/`. Monta o link do e-mail; sem um endereço http ou https, todo pedido de link recebe `auth.email_unavailable` |
  | `Google__ClientId` | Client ID do Google. Vazio desliga o Google |
  | `Apple__ClientId` | Services ID da Apple. Vazio desliga a Apple |
  | `Facebook__AppId`, `Facebook__AppSecret` | ID e segredo do app no Facebook. O Facebook só liga com os dois; o segredo é segredo |
  | `Admin__Emails__0`, `Admin__Emails__1`… | E-mails dos administradores do serviço |
- A sessão é um token JWT com o condomínio, o papel e as permissões (`recurso:ação`).
- Papéis disponíveis: morador, conselheiro, subsíndico, equipe do síndico e síndico. Subsíndico tem as permissões da equipe do síndico e, além delas, lê as conversas com a assistente (`conversations:read`, só dele e do síndico). As concessões de papéis seguem `Sindico.Identity/Domain/Role.cs`.
- Em Gestão → Funcionários, quem tem `members:manage` administra o diretório de zeladores, pessoal da limpeza e porteiros. O cadastro é de contato e fica separado do login. Com `building:read`, `GET /members/employees` lista nome e função e inclui o telefone quando Mostrar contato está marcado. A edição, o e-mail, a unidade e os telefones privados exigem `members:manage`.

## Dados

| Tabela | O que guarda |
|---|---|
| `condos` | O condomínio |
| `users` | A pessoa (e-mail único, pode estar em mais de um condomínio) |
| `memberships` | O vínculo de uma pessoa com um condomínio, com o papel dela ali |
| `employees` | Diretório de funcionários por condomínio com nome, e-mail, telefone, função, unidade opcional e autorização para mostrar o telefone |
| `login_codes` | Códigos de login (só o hash) |
| `password_credentials` | A senha de uma pessoa (só o hash) e quando foi definida. Uma por pessoa, a mesma em todos os prédios dela; não pertence a um condomínio |
| `password_locks` | Senhas erradas seguidas de um e-mail, cadastrado ou não, e até quando ele está bloqueado. Não pertence a um condomínio |
| `access_links` | Link para criar ou trocar a senha, mandado ao e-mail da pessoa: o SHA-256 do token, quando vence, quando foi usado e, se trocado por um novo, quando foi revogado. É da pessoa, não de um condomínio |
| `remembered_devices` | Aparelho que a pessoa pediu para lembrar no prédio: o nome, o e-mail com que entrou, o hash do token de renovação, quando foi lembrado, usado pela última vez, vence e foi encerrado |
| `units` | Unidade: parte do prédio (quando há mais de um condomínio no mesmo prédio), bloco e número, únicos no condomínio |
| `occupancies` | Vínculo pessoa–unidade: proprietário, inquilino ou morador |
| `parts` | Condomínios de um prédio que tem mais de um, com o nome e a ordem dada pela gestão; o nome é único no prédio |
| `building_layouts` | Como o prédio chama as suas construções: torres ou blocos. Uma linha por prédio |
| `tickets` | Chamado: assunto, categoria, situação, quem abriu, prazo de resposta e hora da primeira resposta |
| `ticket_messages` | Mensagens do chamado, de quem abriu e da equipe |
| `ticket_attachments` | Arquivo de um chamado (foto ou documento), enviado pelo site ou pelo WhatsApp |
| `ledger_entries` | Lançamento: data, descrição, categoria, valor em centavos, fornecedor, comprovante e, se cancelado, o motivo |
| `procurements` | Contratação: título, situação, orçamento escolhido e justificativa |
| `quotes` | A proposta de preço de um fornecedor para uma contratação (na tela, "orçamento"). Não é a previsão orçamentária do condomínio, que o sistema não tem |
| `finance_files` | Nome, tipo e tamanho de cada arquivo enviado; os bytes ficam na guarda de arquivos |
| `obligations` | Obrigação do prédio: título, categoria, vencimento (vazio enquanto está a informar), repetição em meses, antecedência do aviso em dias, item do catálogo de onde veio e, se encerrada, quando e por quê |
| `obligation_completions` | Cada vez em que uma obrigação foi feita: o dia, o vencimento que ela cumpriu, observação e documento de comprovação |
| `building_profiles` | O que o prédio tem (elevador, gás encanado, gerador, piscina, funcionários próprios), que decide quais itens do catálogo de obrigações valem para ele, e quando os primeiros passos foram concluídos; um por condomínio |
| `notices` | Aviso: título, texto, quem publicou, quando saiu, a hora escolhida para sair (se agendado), quando o envio começou (vazio enquanto espera) e, se retirado ou cancelado, quando |
| `notice_attachments` | Arquivo publicado junto com um aviso |
| `documents` | Documento do prédio: título, categoria, nome, tipo e tamanho do arquivo e, se removido, quando |
| `document_texts` | O texto lido de um documento, guardado à parte, para a assistente responder perguntas |
| `common_areas` | Área comum: nome, horário, capacidade, regras e como é reservada (sem reserva, com a administração por dia ou por turno, ou em outro lugar, com endereço e instruções), se a equipe aprova e o limite de reservas por pessoa no mês |
| `area_photos` | Nome e tipo de cada foto de uma área comum |
| `building_info` | O que os moradores perguntam sobre o prédio e não é área comum: um item por assunto padrão, mais os itens próprios do prédio |
| `reservations` | Reserva de uma área por uma pessoa, para um dia ou um turno: situação (aguardando, confirmada, recusada, cancelada), observação, motivo e, quando cedeu a vez, a causa (outra foi confirmada ou não foi sorteada) |
| `draw_dates` | Data de sorteio de uma área: o dia, o nome dado pela equipe e quando o sorteio foi feito |
| `visits` | Visita: o dia, o que foi visto, quem registrou e quando e, se cancelada, o motivo |
| `visit_photos` | Nome, tipo e tamanho de cada foto de uma visita |
| `polls` | Enquete: pergunta, explicação, se conta por unidade ou por pessoa, se é só para proprietários, último dia e quando foi encerrada |
| `poll_options` | Opção de uma enquete, com os votos da última contagem parcial publicada |
| `poll_votes` | Voto de uma unidade ou de uma pessoa, conforme a enquete. Um por votante em cada enquete |
| `surveys` | Pesquisa: título, quando abriu e quando encerrou |
| `survey_answers` | Resposta de uma pessoa: nota de 1 a 5 e comentário. Uma por pessoa em cada pesquisa |
| `service_contracts` | O que o serviço prometeu ao prédio: os compromissos que o sistema mede sozinho, cada um ligado ou não, com o seu número |
| `service_commitments` | Compromisso do contrato que o sistema não mede, escrito pelo síndico |
| `service_commitment_marks` | O que o síndico disse sobre um desses compromissos em um mês: cumprido ou não |
| `chat_sessions` | Em que passo está a conversa de um número no WhatsApp. Não pertence a um condomínio, porque existe antes de a pessoa escolher um |
| `chat_inbound_messages` | O identificador de cada mensagem recebida do WhatsApp, para não responder duas vezes à mesma entrega |
| `chat_messages` | Histórico da conversa de uma pessoa com a assistente: o que ela escreveu e o que foi respondido, com o arquivo enviado, se houver. Não guarda o telefone e não é apagado com o tempo |
| `chat_draft_files` | Arquivo que a pessoa mandou antes de o chamado existir, à espera por até 30 minutos. Um dia depois de vencer, a limpeza diária apaga a linha e o arquivo |
| `chat_notice_deliveries` | Cada celular a que um aviso está sendo enviado, gravado antes do envio para não mandar duas vezes. Apagado quando o envio termina |
| `queued_jobs` | Tarefa em segundo plano de um condomínio: o tipo, a tarefa em JSON, as tentativas, até quando está reservada, quando foi feita ou abandonada e o tipo do último erro |
| `queued_job_deliveries` | Quem uma tarefa já alcançou, para uma tarefa retomada não alcançar duas vezes |
| `chat_announcements` | Como foi o envio de um aviso, só em contagens: pelo WhatsApp (enviados, em espera, falhas, sem telefone), por e-mail (enviados e falhas) e quantas pessoas não receberam por caminho nenhum |
| `chat_pending_notices` | Aviso que uma pessoa ainda não recebeu, entregue quando ela escrever |
| `chat_pending_polls` | Enquete de que uma pessoa ainda não foi avisada, mostrada quando ela escrever |
| `chat_pending_updates` | Retorno de chamado ou de reserva que uma pessoa ainda não recebeu, entregue quando ela escrever |
| `change_log`, `access_log` | Quem alterou o quê e quem leu dado sensível |

## Prazo de resposta dos chamados

- A meta é responder em 4 horas úteis. Hora útil: segunda a sexta, das 8h às 18h, no horário de Brasília. Feriado ainda conta como dia útil.
- O prazo (`ResponseDueAt`) é calculado uma vez, na abertura, por `BusinessClock` em `Sindico.Common`, com a hora do servidor. Ninguém edita.
- A primeira mensagem da equipe marca `FirstResponseAt`, também uma vez só. Mensagem da equipe é a de quem tem `tickets:handle` e não abriu o chamado: quem é da equipe e abre um chamado não responde a si mesmo.
- Cada chamado fica em um de quatro estados: correndo, atrasado sem resposta, respondido no prazo, respondido com atraso.
- O percentual do mês é respondidos no prazo dividido por todos os que já foram julgados (no prazo, com atraso e atrasados sem resposta), arredondado para baixo. Chamado ainda dentro do prazo não entra na conta. Sem nenhum julgado, não há percentual.
- `/tickets/search` é a lista da tela de Chamados: filtra (situação, urgentes, atrasados, categoria, aberto em), busca (assunto e protocolo; para a equipe, também nome e unidade de quem abriu), ordena e devolve 20 por vez, com o total e a contagem por situação. `after` é o protocolo do último chamado recebido, não o número da página, para um chamado novo não repetir nem pular linha. Nome e unidade de quem abriu e o primeiro nome de quem respondeu só saem para a equipe; o morador recebe só os próprios chamados. `/tickets` continua devolvendo a lista inteira (até 200) para o Início e o menu.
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
- A situação é calculada na hora da leitura, com o dia de hoje no horário de Brasília: a informar (ainda sem vencimento), vencida (o vencimento passou), a vencer (dentro da antecedência da obrigação, de 0 a 180 dias, 30 se não for dita), em dia, ou encerrada. Ninguém grava a situação.
- Marcar como feita registra o dia, a observação e, se houver, o documento de comprovação. O dia não pode ser futuro. O próximo vencimento é o dia em que foi feita mais a repetição; a que acontece uma vez só é encerrada. O registro guarda o vencimento que cumpriu, e daí sai "no prazo" ou "com atraso".
- Obrigação não é apagada. A que deixa de valer é encerrada com motivo, que todos leem.
- Aviso sai na hora ou é agendado para um dia e hora de Brasília, até um ano à frente. Enquanto espera, só a equipe o vê, e ele pode ser editado, enviado agora ou cancelado; morador e assistente só veem o que já saiu. Depois que saiu não é editado, só retirado. A hora da publicação é a do servidor, a do momento em que o envio começou. O retirado e o cancelado somem da lista e continuam no banco.
- Documento removido some da lista e o arquivo deixa de ser baixado; a linha continua no banco.
- O comprovante de uma obrigação é um documento do prédio (categoria alvarás e laudos), então também aparece na tela de documentos.
- Todo papel lê obrigações, avisos e documentos (`building:read`). Só equipe e síndico alteram (`building:write`).
- O vencimento aparece no site, na tela inicial, e é avisado por e-mail à equipe e ao síndico às 8h de Brasília no primeiro dia da antecedência e no dia do vencimento (tarefas da fila agendadas para a hora, uma vez por pessoa). Sem serviço de e-mail configurado, o aviso não sai. O aviso publicado aparece no site e sai também pelo WhatsApp (ver "Aviso enviado pelo WhatsApp").
- O catálogo de obrigações é uma lista no código, com o que a lei e as normas pedem em Porto Alegre e no Rio Grande do Sul. O que o prédio tem (`building_profiles`) decide o que vale para ele. Nos primeiros passos, no Início, a equipe responde o que o prédio tem, e o que é lei ou norma entra sozinho na agenda (`POST /building/onboarding`); as recomendações a equipe escolhe no catálogo, e cada item entra a informar até alguém dizer quando foi feito pela última vez ou até quando deve ser feito. Só a equipe vê o catálogo.

## Áreas comuns, informações do prédio e reservas

- **Áreas comuns.** A equipe cadastra cada área com horário, capacidade, regras e até 6 fotos. Cada área diz como é reservada: sem reserva, com a administração (uma reserva vale o dia inteiro ou um turno, com até 4 turnos) ou em outro lugar, com o endereço e as instruções, como o portal da administradora.
- **Informações do prédio.** Vinte assuntos padrão que todo prédio responde (internet, lixo, portaria, mudança, garagem, contatos), cada um com pergunta-guia e exemplo, mais os itens próprios de cada prédio. A lista dos assuntos fica no código, nos dois lados: `BuildingInfo.Topics` e `web/src/lib/infoTopics.ts`.
- **Reservas.** Só área reservada com a administração aceita reserva pelo sistema. Qualquer pessoa do prédio pede para si, de hoje até 180 dias à frente. A reserva nasce confirmada ou aguardando a equipe, conforme a área. Reserva confirmada segura o dia ou o turno. Várias pessoas podem aguardar o mesmo: quando a equipe confirma uma, as outras são recusadas e avisadas. A equipe confirma, recusa ou cancela, com motivo opcional; quem pediu pode cancelar a sua.
- **Limite no mês.** A equipe pode pôr em cada área um limite de reservas por pessoa no mês (de 1 a 31). Contam as confirmadas e as que aguardam, no mês do dia pedido; recusada e cancelada não contam. A equipe não é limitada.
- **Data de sorteio.** A equipe marca um dia de uma área como data de sorteio (Réveillon, por exemplo). Quem pede esse dia fica aguardando, mesmo em área sem aprovação, e a equipe não confirma à mão. Ao fazer o sorteio, o sistema escolhe ao acaso um pedido para o dia, ou um para cada turno, recusa os outros e avisa todos. O sorteio roda uma vez só e não se desfaz; antes de rodar, a equipe pode tirar a data, e os pedidos voltam a esperar aprovação.
- **Agenda da equipe.** Um calendário do mês mostra, por dia, reservas confirmadas, pedidos aguardando, conflito (mais de um pedido para o mesmo dia ou turno) e data de sorteio, para todas as áreas ou uma só.
- A assistente do WhatsApp responde com as áreas e as informações cadastradas e avisa quem pediu quando a equipe decide uma reserva. A reserva também é pedida pela conversa, com as mesmas regras do site (ver "Conversa pelo WhatsApp" abaixo).

## Enquetes

A tela fica em `/polls` (menu Enquetes), com um cartão no Início enquanto há enquete aberta. Pelo WhatsApp o morador lista as enquetes abertas em que pode votar e vota pelo número da opção (ou escrevendo a opção); o modelo só reconhece que a pessoa quer as enquetes, nunca escolhe a opção. A conversa pede ao módulo do prédio por `IBallotBox`, que usa as mesmas regras do site. Quem pode votar é avisado pelo WhatsApp quando a enquete abre (ver "Conversa pelo WhatsApp").

- A equipe faz uma pergunta ao prédio inteiro, com 2 a 10 opções de até 24 letras (o que cabe numa lista do WhatsApp). Cada um escolhe uma. É consulta de opinião, sem valor legal: não substitui a votação da assembleia.
- Ao criar, a equipe define se o voto é por unidade ou por pessoa e se é só para proprietários. Isso, a pergunta e as opções não mudam depois.
- **Por unidade:** cada unidade tem um voto, e vale a última resposta de quem é ligado a ela. Quem tem mais de uma unidade responde por todas de uma vez. **Por pessoa:** cada pessoa tem um voto, mesmo com várias unidades.
- Vota quem tem unidade no prédio, seja qual for o papel. Operador de temporada não vota.
- O voto pode ser trocado até o encerramento. A enquete encerra às 20h (horário de Brasília) do último dia, conferido na leitura, sem tarefa agendada. A equipe pode mudar o último dia ou encerrar antes.
- **O voto é secreto.** A equipe vê quais unidades ou pessoas já votaram (`GET /building/polls/{id}/turnout`, só identificadores), nunca o que escolheram. A escolha só volta para quem a fez: nem outra pessoa da mesma unidade vê. O voto fica no banco ligado a quem votou, para poder ser trocado, e fora do registro de alterações.
- **Resultado parcial.** Todos veem durante a votação, a partir de 5 pessoas, e ele só anda de 5 em 5 pessoas. Se andasse a cada voto, bastava comparar a contagem com a lista de quem votou. Contam pessoas, não votos: quem tem muitas unidades não faz a contagem aparecer sozinho. Os votos de uma enquete são gravados um de cada vez, com a linha da enquete travada.
- **Resultado final.** Aparece ao encerrar, com todos os votos, se pelo menos 5 pessoas votaram. Não há divisão por parte do prédio: comparada com um parcial já visto e com a lista de quem tinha votado até ali, ela mostraria o voto de uma pessoa.
- Limites conhecidos: se uma a quatro pessoas votarem depois do último parcial, a diferença para o resultado final mostra as escolhas delas em conjunto; se foi uma pessoa só, mostra o voto dela. Se todos escolherem a mesma opção, o resultado revela o voto de todos. No voto por unidade, quem tem muitas unidades pode ser reconhecido pelo tamanho do número.
- O módulo pergunta quem é ligado a cada unidade por `IUnitDirectory`, declarado em `Sindico.Common` e implementado pelo módulo de unidades.

## Visita semanal

- O compromisso é uma visita por semana. A semana vai de segunda a domingo e conta no mês da sua segunda-feira.
- Cada semana fica em um estado: visitada, sem visita (acabou sem nenhuma), atual ainda sem visita, ainda não começou, ou anterior à primeira visita.
- O percentual do mês é semanas visitadas dividido por semanas julgadas (visitadas e sem visita), arredondado para baixo. A semana atual sem visita só é julgada depois do domingo.
- As semanas anteriores à primeira visita do condomínio não são julgadas: a contagem começa com a primeira visita registrada.
- O dia da visita não pode ser futuro. A hora do registro é a do servidor. Visita não é editada: a errada é cancelada com motivo, continua na lista e deixa de contar.
- Cada visita tem até 8 fotos (JPEG, PNG ou WebP). O site reduz a foto para 1600 pixels no lado maior antes de enviar; se o navegador não conseguir, a foto vai como está.
- Todo papel lê as visitas e as fotos (`service:read`). Só equipe e síndico registram (`service:write`).

## Pesquisa de satisfação

- A equipe abre uma pesquisa por vez. A pergunta é fixa: quanto a pessoa está satisfeita com a gestão, de 1 a 5, com comentário opcional.
- Cada pessoa responde uma vez e pode trocar a resposta enquanto a pesquisa está aberta. Quem tem `service:write` é quem está sendo avaliado e não responde.
- O resultado tem a média com uma casa, o percentual de satisfeitos (nota 4 ou 5, arredondado para baixo) e quantas respostas cada nota teve.
- Enquanto a pesquisa está aberta, só a equipe vê o resultado parcial. Depois de encerrada, todos veem.
- Só a equipe lê os comentários, sem quem escreveu e ordenados por nota e texto, nunca por hora. A pessoa é guardada só para valer uma resposta por pessoa; nenhuma rota devolve quem respondeu, e o comentário fica fora do registro de alterações.
- Limite conhecido: em prédio pequeno, com poucas respostas, a equipe pode deduzir quem escreveu um comentário.

## Contrato do prédio e relatório do serviço

O contrato é uma lista por prédio, com dois tipos de compromisso.

- **Medidos pelo sistema** (`ServiceContract`, no módulo Service). São cinco, e cada prédio liga só os que o seu contrato promete:
  - responder chamado em N horas úteis (1 a 72);
  - N visitas por semana (1 a 7) ou por mês (1 a 31);
  - comprovante em toda despesa;
  - N orçamentos por contratação (1 a 5);
  - obrigações do prédio em dia.
- **Escritos pelo síndico** (`CustomCommitment`, até 10 por prédio). O sistema não mede; a cada mês o síndico marca cumprido ou não (`CommitmentMark`). Um compromisso retirado continua aparecendo nos meses em que foi marcado.
- Sem contrato gravado, valem os cinco medidos ligados, com 4 horas, 1 visita por semana e 3 orçamentos.
- Todos leem (`GET /service/contract?month=`). Só o síndico altera (`PUT /service/contract`) e marca (`PUT /service/commitments/{id}/marks/{mês}`), com a permissão `contract:write`. Tudo fica no registro de alterações.
- Chamados e contratações leem os números pela interface `IServiceTerms`, declarada em `Sindico.Common`, sem referenciar o módulo Service. Prédio que desligou o compromisso de orçamentos pede um orçamento só.
- A mudança não é retroativa para chamados: cada um guarda o prazo carimbado na abertura. Contratações e visitas usam o contrato em vigor na hora da consulta, então mudar o número de visitas muda também a leitura dos meses passados.
- Visitas por mês: o mês é cumprido assim que tem as visitas, e não cumprido quando termina sem elas. Visitas por semana: a semana precisa ter o número prometido.
- O painel (`/commitments`) e o relatório do mês (`/report`, feito para imprimir) mostram só o que o contrato do prédio promete. Nenhum dos dois tem rota própria na API: chamam as rotas de cada módulo, e o relatório lê também a marca (abaixo).
- **Marca no relatório** (`ServiceBrand`, uma por prédio). O síndico cadastra em Informações do prédio o nome da empresa ou do síndico profissional e um logotipo (JPEG, PNG ou WebP, reconhecido pelos primeiros bytes, até 10 MB, guardado em `IFileStore`). O relatório do mês mostra os dois no topo do cabeçalho, também na impressão; sem marca, começa pelo título. Todos leem (`GET /service/brand` e `GET /service/brand/logo/{id}`); só o síndico altera (`PUT /service/brand`, `POST` e `DELETE /service/brand/logo`), com `contract:write`. Logotipo novo ganha id novo; o substituído ou retirado deixa de ser lido.

## Partes desligadas no piloto

Contratações, visitas e pesquisa de satisfação estão desligadas no site, por uma chave única em `web/src/app/features.ts`. Contas foram religadas a pedido do síndico do piloto, para a importação do extrato. Documentos ficam ligados, porque a assistente do WhatsApp responde com a convenção e o regimento guardados ali.

- Uma parte desligada perde a entrada no menu, as telas (o endereço volta para o início), os cartões nas outras telas e os compromissos medidos com ela: comprovante em toda despesa depende de contas, número de orçamentos depende de contratações e visita semanal depende de visitas.
- O contrato gravado não muda. O editor esconde esses compromissos e, ao salvar, mantém o que o contrato tinha.
- A API continua servindo tudo, com as mesmas permissões. Religar é trocar o valor na chave; nada foi apagado.
- O comprovante de uma obrigação é guardado como documento.
- Os testes do site ligam todas as partes antes de cada caso; `features.test.tsx` cobre o site com elas desligadas.

## Painel de compromissos

- A tela `/commitments` do site junta, para o mês escolhido, o percentual de chamados respondidos no prazo, o de despesas com comprovante e o de semanas com visita; e, para hoje, as obrigações vencidas e o resultado da última pesquisa encerrada.
- Não existe rota própria: a tela chama as rotas de cada módulo. Assim um módulo continua sem conhecer o outro.

## Partes do prédio

- Um prédio pode ter mais de um condomínio com o mesmo síndico e a mesma assembleia (residencial, comercial, estacionamento). Cada um é uma parte. Prédio que é um condomínio só não tem parte e nada muda para ele.
- A parte é um rótulo da unidade (`Unit.Part`), escrito do mesmo jeito que o bloco: maiúsculas, sem espaços sobrando.
- Os condomínios do prédio são um cadastro (`parts`, entidade `Part`), na ordem que a gestão deu, mantido em "Dados do prédio" (`GET` e `PUT /units/layout`, com `units:write` para alterar). A unidade só aceita uma parte cadastrada; prédio com um condomínio só não tem nenhuma linha e as unidades ficam sem parte. O cadastro tem zero ou de 2 a 20 nomes.
- Quando um prédio com unidades passa a ter mais de um condomínio, as unidades sem parte vão para o primeiro da lista, para que nenhuma fique lendo só a conta geral. Voltar para um só é recusado enquanto houver unidades em mais de um.
- Corrigir o nome de um condomínio muda, na mesma transação, as unidades e a conta dos lançamentos e dos extratos importados daquela parte, que são ligados pelo nome. O módulo de unidades avisa quem guarda o nome por `IPartObserver` (`Sindico.Common`), implementado pelo módulo de contas (`PartAccounts`). Remover só vale para condomínio sem unidade e sem lançamento.
- A importação que traz um nome de condomínio que o prédio não tem devolve os nomes em `newParts` e só cria com `createParts`, depois de a gestão confirmar na tela.
- O prédio guarda também como chama as construções, torres ou blocos (`building_layouts`, `BlockWord`). É só a palavra que a tela mostra.
- Cada lançamento das contas pertence a uma conta (`LedgerEntry.Account`): a de uma parte ou a geral (vazio), que é o que todas dividem.
- Quem registra as contas (`finance:write`) lê todas. Os outros leem a geral e as das partes em que têm unidade: no extrato, nos totais em dinheiro e no comprovante. Comprovante de conta que a pessoa não lê responde como não encontrado.
- O percentual de despesas com comprovante é sempre do prédio inteiro, porque é um compromisso mostrado a todos e não revela valor.
- O módulo de contas pergunta as partes por `IPartDirectory`, declarado em `Sindico.Common` e implementado pelo módulo de unidades, sem um referenciar o outro. Ele responde pelo cadastro, na ordem da gestão.
- Chamados, avisos, obrigações, visitas, pesquisa, enquetes, documentos e contratações continuam do prédio inteiro.

## Quem sai da unidade e quem sai do prédio

- Sair do prédio é uma coisa só, feita por `MemberDesk.RemoveAsync` (Identity): em Pessoas (`DELETE /members/{userId}`) ou por "Saiu da unidade" quando era a única unidade de um morador (`POST /units/{id}/residents/{userId}/exit`, que chega lá por `IMemberExit`, de `Sindico.Common`).
- Antes de salvar, cada `IMembershipObserver` encerra o que o seu módulo guarda da pessoa, na mesma operação: os vínculos com unidades (`UnitDepartures`), os aparelhos lembrados e a senha (Identity) e as reservas de hoje em diante, pendentes ou confirmadas (`BookingDepartures`, Building), que ficam canceladas com a causa `PersonLeft`. As reservas de dias passados, os chamados e o registro de alterações ficam como estavam.
- "Saiu da unidade" mantém o acesso de quem tem outra unidade no prédio ou um papel diferente de morador (`UnitExit`). Papel de equipe só é tirado em Pessoas, e por isso o último síndico nunca perde o acesso por sair de uma unidade.
- A sessão que a pessoa já tinha aberta vale até o token vencer; ela não consegue renovar nem entrar de novo.

## Administrador do serviço

O administrador é quem opera o serviço, acima de todos os prédios. Não é um papel dentro de um prédio.

- Quem é administrador está na configuração do servidor (`Admin:Emails`), nunca no banco. Ninguém vira administrador pelo sistema. Tirar o e-mail da lista corta o acesso na hora, porque a lista é lida a cada pedido.
- A sessão de administrador sai só pelo código no e-mail ou pelo Google; por senha, link por e-mail, Apple ou Facebook o administrador entra só como membro de um prédio, como qualquer pessoa. A sessão do administrador não pertence a nenhum prédio e não tem nenhuma permissão de prédio: só abre `/admin/condos`.
- Ele lista os prédios (síndico, pessoas, unidades), cria um prédio com o síndico dele e entra em um prédio.
- Entrar em um prédio troca a sessão por uma de síndico daquele prédio. O administrador não vira membro: a lista de pessoas do prédio fica como estava. Cada entrada grava uma linha no registro de acessos do prédio (`condo` / `admin_entry`), que o síndico lê em `/audit/access-log` e na tela de auditoria (`/audit`, aba "Acessos a dados pessoais"). O que ele cria, altera ou remove lá dentro aparece na aba "Alterações", com o nome dele e gravado como administrador do serviço (`Admin`), e não como síndico: a sessão que ele recebe leva a marca `admin_entry`, que não dá nenhum poder.
- O filtro por condomínio só é desligado nestes lugares, conferidos por teste de arquitetura: no início da sessão (`SessionStart`), na lista de prédios do administrador (`ListCondos`), na contagem de unidades por prédio (`UnitCensus`), no gasto da IA por prédio (`ModelSpending`), na busca pelo celular no início de uma conversa (`PhoneDirectory`), na pergunta se a pessoa está em outro condomínio (`SharedAccounts`) e na busca das tarefas em segundo plano que venceram (`JobRunner`).
- No site, a tela fica em `/admin`. Dentro de um prédio aparece uma faixa com "Voltar aos prédios".
- Em desenvolvimento o administrador é `admin@exemplo.test`.

## Registro de acessos a dados pessoais

Quem recebe dados pessoais de outra pessoa deixa uma linha no registro de acessos do prédio, pelo `IAccessLog` (`Sindico.Common`, implementado no Audit). A linha guarda quem abriu, quando, por onde, o quê e quais campos. Nunca o valor visto.

| O que foi aberto | Rota | Registro (`resource`) | De quem (`resourceId`) | Campos |
|---|---|---|---|---|
| Lista de pessoas | `GET /members` | `member_list` | o prédio | `email`, `name`, `phone` |
| Cadastro de uma pessoa | `GET /members/{userId}` | `member` | a pessoa | `email`, `name`, `phone` |
| Contatos dos funcionários, como a equipe vê | `GET /members/employees` com `members:manage` | `employee_list` | o prédio | `email`, `name`, `phone`, `unit` |
| Unidades com os nomes das pessoas (um andar, um filtro ou uma busca) | `GET /units/cards` | `unit_people` | o prédio | `name`, `unit` |
| Uma unidade com as pessoas e os contatos | `GET /units/{unitId}` | `unit_people` | o prédio | `email`, `name`, `phone`, `unit` |
| Conversa de uma pessoa com a assistente | `GET /conversations/{userId}` | `conversation` | a pessoa | `messages` |
| Lista de quem conversou com a assistente, com a última mensagem de cada pessoa | `GET /conversations` | `conversation_list` | o prédio | `messages` |
| Perguntas que a assistente não soube responder | `GET /conversations/summary` | `conversation_summary` | o prédio | `questions` |
| Entrada do administrador do serviço | `POST /admin/condos/{id}/enter` | `condo` | o prédio | `admin_entry` |

- Uma lista grava uma linha por pedido, e não uma por pessoa listada.
- Quem abre os próprios dados não grava nada: `/me`, o próprio cadastro, a própria conversa, ou uma lista em que só a própria pessoa aparece (`PersonalRead`).
- A linha é gravada antes da resposta. Se gravar falhar, o pedido falha e o dado não sai.
- Só o síndico lê o registro (`audit:read`), em `/audit/access-log`. Nenhuma rota altera ou apaga uma linha.
- Ficam de fora, por não levarem contato de ninguém: `GET /units` (só os ids das pessoas de cada unidade; nome e contato vêm de `/members`) e o arquivo que a assistente mandou em uma conversa (foto de área ou anexo de aviso, que é do prédio). O diretório de funcionários que o morador vê também não grava: mostra só o telefone que o prédio escolheu mostrar a todos (`ShowContact`).
- Dois testes impedem que uma rota nova escape. A varredura `PersonalDataSweepTests` chama toda rota da API dentro de um prédio e falha se uma resposta com e-mail ou telefone de outra pessoa não gravou exatamente uma linha. O teste de arquitetura `Answers_with_the_contact_of_a_person_record_the_read` falha, sem Docker, se um arquivo que monta resposta com `Email` ou `Phone` não usa o `IAccessLog`. Nos dois, a exceção entra em uma lista com o motivo.

## Guarda de arquivos

- `IFileStore` (em `Sindico.Common`) guarda os bytes; as tabelas `finance_files`, `documents` e `visit_photos` guardam o que cada arquivo é. A chave é `<condomínio>/<arquivo>`. As regras comuns (tipos aceitos, tamanho, nome limpo, chave) ficam em `FileRules`, em `Sindico.Common`.
- Uma vez por dia (`Jobs:SweepInterval`) e ao subir, o `FileSweep` percorre a guarda, condomínio por condomínio. Arquivo vencido (`IExpiringFiles`: hoje, o rascunho da conversa abandonado há mais de um dia) é apagado da guarda e depois da tabela. Arquivo com mais de um dia que nenhum módulo reconhece (`IFileOwner`, um por módulo que guarda arquivos) vai para o registro do servidor, com o condomínio e a chave, e não é apagado: um módulo esquecido na conferência perderia os arquivos.
- Com `Files:BlobContainer` (o endereço de um contêiner do Azure Blob Storage) a guarda é o Blob (`BlobFileStore`, em `Sindico.Common.Infrastructure/Storage`, onde `FileStoreRegistration.AddFileStore` escolhe entre os dois), como em produção, onde as versões e os apagados ficam guardados. Sem ele, é uma pasta do disco (`DiskFileStore`), configurada em `Files:Root`; em desenvolvimento, sem configuração, usa `src/Sindico.Api/var/files`, fora do git. Fora de desenvolvimento a API não sobe sem um dos dois.
- Só PDF, JPEG, PNG e WebP, até 10 MB. O tipo é reconhecido pelos primeiros bytes do arquivo, não pelo que o navegador declara, e o download manda `X-Content-Type-Options: nosniff`.
- O download exige login e a permissão de leitura do módulo (`finance:read`, `building:read` ou `service:read`), e a linha do arquivo passa pelo filtro do condomínio: um prédio não lê arquivo de outro, nem vincula arquivo de outro a um lançamento.

## Para onde vai

Decidido em 07/12/2026. Desta metade, a primeira versão da conversa pelo WhatsApp já existe (ver "Conversa pelo WhatsApp" abaixo); o resto ainda não foi construído.

### Quem usa o quê

| Quem | Por onde | O que faz |
|---|---|---|
| Morador e proprietário | WhatsApp, para tudo | Recebe aviso e resposta de chamado, abre chamado com foto, consulta as contas da parte dele, responde a pesquisa |
| Síndico, equipe e conselho | Site | Tudo o que o site já faz hoje |
| Administrador do serviço | Site, em `/admin` | Lista os prédios, cria prédio, entra em um prédio |
| Síndico, por conversa | Servidor MCP | Operar o prédio por conversa. É fase 2 |

As telas do morador no site ficam como estão e não recebem mais investimento. Se o morador terá também o site ou só o WhatsApp ainda não foi decidido.

### Como as partes vão se ligar

```mermaid
flowchart LR
    morador["Morador e proprietário<br/>WhatsApp"]
    gestao["Síndico, equipe, conselho<br/>e administrador<br/>navegador"]
    meta["Meta<br/>API do WhatsApp"]
    subgraph azure["Azure, região West US 3 (Brazil South quando houver cota)"]
        web["Site<br/>App Service"]
        api["API<br/>App Service"]
        conversa["Motor de conversa<br/>módulo novo da API"]
        worker["Worker<br/>notificações a enviar"]
        db[("Azure SQL")]
        arquivos[("Arquivos<br/>Blob Storage")]
    end
    ia["Modelo de IA<br/>Claude Haiku 5.5 e Sonnet 5.5"]
    email["E-mail<br/>(a escolher)"]

    morador <--> meta
    meta -- "mensagem recebida" --> conversa
    conversa -- "resposta" --> meta
    worker -- "notificação" --> meta
    conversa --> ia
    conversa --> api
    gestao --> web
    web -- "/api" --> api
    api --> db
    api --> arquivos
    worker --> db
    api -. "código de reserva" .-> email
```

### Motor de conversa

- É um módulo novo, independente do canal: recebe uma mensagem de um número, descobre a pessoa, entende o pedido, chama os mesmos casos de uso que o site chama e devolve a resposta.
- A pessoa é reconhecida pelo celular, que passa a fazer parte do cadastro. Número desconhecido não vê nada do prédio.
- As regras de quem vê o quê não mudam: o morador lê a conta geral e a da própria parte, e só os próprios chamados.
- Texto livre é entendido por um modelo de IA, com menu de opções como reserva quando ele não entender.
- O modelo só chama ferramentas com as permissões da pessoa que escreveu. Ele não decide permissão.
- Um simulador de conversa no site do administrador permite testar tudo sem conta na Meta.

### Conversa pelo WhatsApp: o que já existe

- **Celular no cadastro.** O celular fica no vínculo da pessoa com o prédio (`Membership.Phone`), não na conta. Assim o síndico de um prédio só responde pelo número dentro do próprio prédio. É guardado só com dígitos e código do país; número digitado sem o `+`, com 10 ou 11 dígitos, é tomado como brasileiro. A comparação ignora o nono dígito dos celulares brasileiros, porque o WhatsApp informa o número ora com ele, ora sem.
- **Módulo `Sindico.Conversation`.** Recebe a mensagem de um número, acha a pessoa (`IPhoneDirectory`, implementado pelo módulo de identidade) e lê o que ela escreveu com o modelo da Anthropic: abrir chamado, meus chamados e avisos. Sem o modelo (sem chave, sem crédito ou fora do ar) a conversa segue um menu numerado com as mesmas opções; com ele o menu não aparece. Pergunta sobre o prédio é respondida a partir dos documentos que a equipe marcou em Documentos (`IBuildingKnowledge`); o texto deles é lido uma vez, na hora do envio, e página escaneada é transcrita pelo modelo. As áreas comuns (horário, capacidade, como reservar, regras) e as informações do prédio cadastradas pela equipe entram na mesma resposta, depois dos documentos, e valem quando discordam de um deles. Quando a pergunta pede fotos de uma área, as fotos cadastradas seguem junto. Chama as mesmas regras do site por interfaces de `Sindico.Common` (`IRequestDesk`, `INoticeBoard`): o prazo do chamado vem do contrato e do relógio do servidor, e a pessoa só lista os próprios chamados.
- **Número desconhecido** recebe uma resposta fixa e não vê nada. Número cadastrado em mais de um prédio escolhe o prédio e pode trocar.
- **Texto livre, com o menu por baixo.** Com `Anthropic:ApiKey` preenchida, a pessoa escreve com as próprias palavras e um modelo da Anthropic (Claude, `claude-haiku-5-5` por padrão) classifica o que ela quer: abrir chamado, complementar o chamado recém-aberto, ver os próprios chamados, ver avisos, falta um detalhe, pergunta que só a equipe responde, ou assunto de fora. O modelo só classifica e sugere categoria e assunto; tudo o que a pessoa lê como fato vem do banco. Os números do menu continuam valendo, e se o modelo falhar, recusar ou responder fora do formato a conversa volta ao menu. Sem a chave, a conversa é só o menu.
- **Quem responde.** Toda resposta lida pelo modelo abre com uma linha que diz quem está falando: `*Assistente virtual · <nome do prédio>*` (só `*Assistente virtual*` enquanto o número ainda não foi reconhecido num prédio). Sem a chave, a conversa é o menu numerado e a linha não aparece. O histórico guarda a resposta sem essa linha. O parágrafo de apresentação que abria a conversa saiu; `chat_sessions.introduced_at` ficou sem uso.
- **O que vai para a Anthropic.** O texto da mensagem, o rascunho do mesmo pedido, o assunto do chamado recém-aberto e a lista de categorias. Para responder uma pergunta, vão também os textos que a equipe cadastrou: áreas comuns, informações do prédio e os documentos marcados para respostas. Não vão nome, telefone, nome do prédio nem arquivos de chamado. Mensagem de número desconhecido não chega ao modelo.
- **Reserva pela conversa.** Para as áreas reservadas com a equipe, a assistente diz como está um dia (livre, pedido aguardando a administração, por sorteio ou já reservado, por turno quando a área tem turnos) e pede a reserva, sem dizer quem reservou ou pediu. O modelo só devolve a área (uma das cadastradas), a data e o turno; o que faltar a assistente pergunta, e o que já se sabe segue no rascunho da sessão. A regra é uma só para o site e a conversa (`BookingDesk` no módulo do prédio, atrás de `IBookingDesk`): dia confirmado é recusado, limite por mês, sorteio e aprovação valem igual. Quem reservou também cancela pela conversa ou pelo site, até a véspera; no dia, só a equipe cancela.
- **Documento pela conversa.** Quem pede um documento (a convenção, o regimento, uma ata) recebe o arquivo na conversa. São os mesmos documentos que a pessoa baixa no site, marcados ou não para respostas. O modelo escolhe entre os títulos cadastrados; sem título claro, a assistente lista os que tem.
- **Resposta sem oferta de chamado.** A resposta a uma pergunta não termina mais oferecendo chamado. Se a pessoa disser que não entendeu, que está errado ou que não era isso, a assistente abre o chamado com a pergunta e manda o protocolo.
- **Foto e documento no chamado.** Imagem e documento recebidos pelo WhatsApp são baixados da Meta, conferidos pelas mesmas regras de qualquer arquivo (PDF, JPEG, PNG ou WebP, até 10 MB) e guardados como `TicketAttachment` (até 10 por chamado). Arquivo que chega antes do pedido espera como rascunho (`chat_draft_files`) por até 30 minutos; arquivo que chega logo depois de um chamado aberto na conversa entra nele. Só a equipe e quem abriu o chamado leem os arquivos. Áudio e vídeo recebem um pedido para escrever.
- **Perigo imediato.** Quando o modelo marca a mensagem como emergência, a resposta começa com os telefones 193 e 190 e o chamado abre como urgente (`Ticket.Urgent`). Logo depois de salvo, sai um e-mail (`UrgentAlert`, no módulo de chamados) para cada pessoa que atende chamados naquele prédio, a equipe e o síndico, achadas por `ITeamDirectory` (declarada em `Sindico.Common`, feita no módulo de identidade, que lê só o prédio da conversa). A hora do primeiro aviso que saiu fica em `Ticket.AlertedAt`, pelo relógio do servidor. Falha de e-mail não desfaz o chamado: fica no registro, sem o endereço. A equipe marca e desmarca a urgência no site (`PUT /tickets/{id}/urgent`), o que não manda e-mail nem muda o prazo ou a hora do aviso. Ainda não há aviso por SMS: o serviço não foi escolhido.
- **O que fica guardado.** O passo da conversa por número (`chat_sessions`), o identificador de cada mensagem recebida (`chat_inbound_messages`) e o histórico da conversa de cada pessoa já reconhecida em um prédio (`chat_messages`): o que ela escreveu e o que foi respondido. O histórico é o registro do atendimento: a equipe lê em Conversas e ele não é apagado com o tempo. O telefone não fica no histórico, e o texto das mensagens não é escrito no registro do servidor. Mensagem de número desconhecido não é guardada. O rascunho de um pedido que a pessoa ainda não terminou de descrever fica por até 30 minutos em `chat_sessions.draft`. Uma conversa parada por 30 minutos volta ao começo.
- **Retorno pelo WhatsApp.** Quando a equipe responde ou conclui um chamado, ou confirma, recusa ou cancela uma reserva, quem pediu é avisado. Quem escreveu no último dia recebe na hora; os demais recebem na próxima mensagem que mandarem (`chat_pending_updates`). O retorno entra na fila de tarefas na mesma transação da resposta, da conclusão ou da decisão (ver "Tarefas em segundo plano").
- **Webhook da Meta** (`/webhooks/meta`). O `GET` responde à verificação da Meta com o token de verificação. O `POST` só é aceito com a assinatura `X-Hub-Signature-256` feita com a chave secreta do app; sem a chave configurada, tudo é recusado. Cada mensagem roda no próprio escopo, com o prédio da pessoa. Foto, áudio e outros tipos chegam como texto vazio; o toque num botão de modelo chega como o texto do botão.
- **Envio.** `MetaSender` chama a Graph API com o token de acesso. Sem configuração, não envia e avisa no registro.
- **Simulador.** Na tela do administrador (`POST /admin/chat`), conversa como um celular cadastrado, sem a Meta. O que ele faz é de verdade.
- **Aviso com arquivos.** Um aviso leva até 5 arquivos (PDF, JPEG, PNG ou WebP), guardados como `NoticeAttachment` e lidos por quem lê avisos, enquanto o aviso não for retirado.
- **Aviso enviado pelo WhatsApp.** Ao publicar, o aviso entra na fila de tarefas na mesma transação (`NoticeAnnouncement`) e o executor manda para cada pessoa do prédio com celular cadastrado e permissão de ler avisos. Quem escreveu nas últimas 23 horas recebe na hora o texto e os arquivos. Quem não escreveu fica com o aviso em espera (`chat_pending_notices`) e recebe o modelo aprovado pela Meta, se `Meta:NoticeTemplate` estiver preenchido; o aviso em si chega quando a pessoa escrever de novo. Aviso retirado antes disso não é entregue. O resultado fica só em contagens (`chat_announcements`): recebeu, em espera, falhou e sem celular; a tela de avisos mostra isso para a equipe.
- **Aviso por e-mail.** Depois dos celulares, na mesma tarefa, o aviso inteiro vai por e-mail a quem o WhatsApp não levou o texto todo: quem está sem telefone, quem teve falha, quem recebeu só o modelo e, quando o texto passa de 700 caracteres, todos. É texto simples, com título, aviso e os nomes dos arquivos, que ficam no painel. Quem envia é `IMemberMailer` (em `Sindico.Common`, implementado pela identidade): recebe só os ids das pessoas, manda uma mensagem para cada uma e grava a pessoa antes de enviar (`ISendOnce`), então ninguém recebe duas vezes. As enquetes usam a mesma peça. Sem provedor de e-mail nada sai, a contagem antes do envio diz isso (`emailOn`) e quem ficou sem WhatsApp conta como não alcançado.
- **Aviso agendado.** A tarefa do aviso entra na fila para não rodar antes da hora escolhida e leva essa hora. Se a equipe muda a hora, entra outra tarefa e a antiga não envia nada; se cancela, nenhuma envia. Com o servidor parado na hora marcada, o aviso sai quando ele volta. Quem recebe é contado no momento do envio.
- **Enquete avisada pelo WhatsApp.** Ao abrir, a enquete entra na fila de tarefas na mesma transação (`PollAnnouncement`) e o executor avisa só quem pode votar nela e tem celular cadastrado. Quem escreveu nas últimas 23 horas recebe na hora a pergunta, o prazo e como votar, sem as opções: um número respondido horas depois seria lido como opção do menu. Quem não escreveu fica com a enquete em espera (`chat_pending_polls`) e recebe o mesmo modelo dos avisos (`Meta:NoticeTemplate`), com "Enquete: …" no lugar do título; quando escreve, vê as opções e já responde com o número. Enquete encerrada ou já respondida nesse meio tempo não é mostrada. A tela não mostra contagem desse envio, e não há lembrete para quem não votou.
- **Limite conhecido da fila.** A fila é uma tabela e sobrevive a um deploy: o que foi publicado ou respondido com o servidor parando sai quando ele volta. O limite que sobra é o do envio interrompido: se o servidor parar entre gravar uma pessoa e mandar para ela, essa pessoa não recebe na hora (nunca recebe duas vezes) e o aviso conta como falha; ele continua no site e na opção de avisos da conversa. Com o Worker parado e a API sem `Jobs:RunInApi`, nada sai até um dos dois voltar.
- **Recusa da Meta** vai para o registro com o código de erro (por exemplo 131005), sem o texto nem o número.
- **Ainda falta:** envio de arquivo no chamado pelo site; áudio; consulta de contas; pesquisa.

### Notificações

- Aviso novo, resposta e mudança de situação de chamado, pesquisa aberta e lembrete de obrigação que afeta o prédio.
- Mensagem que o sistema inicia só sai com modelo aprovado pela Meta e é cobrada por mensagem. Resposta dentro de 24 horas depois que o morador escreveu sai sem modelo; desde outubro de 2026 também é cobrada depois das 1.000 primeiras do mês.
- O Worker já cuida da fila de tarefas (avisos, retornos e leitura de documentos) e da limpeza de arquivos; as notificações novas entram nessa fila.

### Login do site

- A sessão dura 8 horas e vive só na aba (`sessionStorage`). Entra-se com e-mail e senha, Google, Apple, Facebook ou código de 6 números por e-mail. Detalhes em "Login e papéis".
- Na entrada, por qualquer um desses caminhos, a pessoa pode marcar "lembrar este aparelho por 30 dias". O link do e-mail, que cria a senha, não lembra aparelho. O servidor grava o aparelho lembrado (`RememberedDevice`, que pertence ao prédio da sessão) com validade de 30 dias contada pelo `TimeProvider`, e entrega uma vez um token de renovação, do qual guarda só o hash. O site guarda o token no `localStorage`; ao abrir o painel sem sessão, troca o token por uma sessão nova de 8 horas em `POST /auth/renew`, sem provar o e-mail de novo.
- O token de renovação só serve para isso e só no prédio em que foi emitido: o pedido diz o prédio, o servidor o fixa antes de ler qualquer coisa e o filtro do condomínio continua ligado, então um token de outro prédio não acha aparelho. Como as outras entradas, `POST /auth/renew` tem freio de tentativas por endereço (30 em 15 minutos); a recusa por excesso responde 429 antes de ler o token, e o site guarda o aparelho para a próxima vez. Renovar não estende os 30 dias e dá o papel que a pessoa tem agora. Não renova se o aparelho foi encerrado, se venceu, se a pessoa saiu do prédio, se o e-mail dela mudou ou se ela criou ou trocou a senha depois de lembrar o aparelho (em qualquer prédio, para que uma senha nova tire quem entrou com a antiga). A sessão do administrador não lembra aparelho.
- Em "Minha conta" a pessoa vê os aparelhos lembrados no prédio e encerra qualquer um; sair da conta encerra o aparelho em que ela está. `RememberedDevices.EndAllOfAsync` (em `Sindico.Identity/Infrastructure`) é o ponto único que encerra todos os aparelhos de uma pessoa no prédio. `RememberedDeviceDepartures` o chama quando a pessoa sai do prédio ou troca de e-mail, na mesma gravação da mudança (`MemberDesk`).
- Limite conhecido: o token fica no `localStorage`, ao alcance de um script que rode no site. É o mesmo risco do token da sessão, que já vive no navegador; quem não quer isso não marca a opção, e o aparelho se encerra pela conta.
- Vai para: chave de acesso (digital, rosto ou PIN do aparelho). O código por e-mail fica como reserva para aparelho novo.
- O e-mail sai pelo Resend, ligado pelas variáveis `Resend__ApiKey` e `Resend__From`. Sem ele, ficam Google, Apple, Facebook e a senha de quem já tem uma; o código e o link da senha dependem do e-mail. Microsoft é possível e depende de criar a credencial.
- A regra de quem entra não muda: só e-mail cadastrado em um prédio ou na lista de administradores.

### Hospedagem

- Hoje: Azure, região West US 3, desde 10/12/2026. Site e API em App Service, no mesmo plano; a API também faz as tarefas em segundo plano; banco em Azure SQL; arquivos em Blob Storage. Imagens publicadas no GHCR pelo GitHub Actions. O passo a passo está em [deploy-azure.md](deploy-azure.md).
- Depois: Brazil South, para os dados dos moradores ficarem no Brasil, quando a assinatura tiver cota de App Service lá.
- O e-mail em produção depende de ligar o Resend (ver "Login do site"); até lá a entrada é só pelo Google.
- A estimativa de custo está em [custos.md](custos.md).

### Ordem de construção

1. Login sem código. Entrar com Google e lembrar o aparelho por 30 dias feitos; falta a chave de acesso.
2. Corrigir cadastro (editar e apagar unidade, remover pessoa, trocar e-mail) e importar planilha de unidades e pessoas. Feito.
3. Celular no cadastro, motor de conversa e simulador. Feito, com texto livre lido pela IA.
4. Varredura automática de isolamento entre prédios e freio de tentativas no login. Feito.
5. Subir no Azure: servidor, banco, cópia de segurança, repositório no GitHub. Feito, em West US 3 e sem e-mail.
6. Ligar o WhatsApp de verdade e, depois, hóspedes de temporada e visitantes pela conversa.

O que vem depois e em que ordem está em [roadmap.md](roadmap.md).

## Fora por enquanto

Boletos e cobrança, controle de portaria e o servidor MCP do síndico (fase 2).

## Decisões em aberto

- Se o morador terá o site além do WhatsApp.
- Como é a portaria do primeiro prédio, que define a lista de hóspedes e visitantes.
- Quem além da equipe lê todas as contas de um prédio com partes (o conselheiro hoje vê como morador).
- Se a meta de visita é mesmo semanal e se a pesquisa deve ter mais perguntas (depende da conversa com o primeiro prédio).

Dependem do dono do projeto, porque são cadastros em empresas: a conta na Meta para a API do WhatsApp, a assinatura do Azure e, se quiser o botão, a credencial do Google.
