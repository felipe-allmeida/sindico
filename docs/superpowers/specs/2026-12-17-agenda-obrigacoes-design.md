# Agenda de obrigações do prédio (issue #52)

Data: 2026-12-17. Situação: aprovado.

## Por que

Hoje a agenda de prazos de um prédio começa vazia, e o síndico precisa lembrar sozinho de cada laudo, alvará e
manutenção obrigatória. Além disso, ninguém é avisado de nada: o síndico só descobre que algo venceu se abrir o site.
A proposta é o sistema trazer pronto o catálogo do que a lei e as normas pedem, perguntar ao síndico quando cada item
foi feito da última vez e avisar a equipe antes do vencimento.

Para quem: o síndico e a equipe dele, que cuidam de vários prédios (o síndico do piloto tem cerca de 40). Os
moradores continuam vendo os prazos como hoje.

## Objetivos

- Um catálogo de obrigações no código, com periodicidade, antecedência do aviso, base legal ou norma em uma linha, de
  onde vem a exigência (lei, norma técnica ou recomendação) e de quais equipamentos depende.
- Uma lista curta do que o prédio tem (elevador, gás canalizado, gerador, piscina, funcionários próprios), que decide
  quais itens do catálogo valem para ele.
- Montar a agenda pelo catálogo, tanto em prédio novo quanto nos prédios que já existem.
- Obrigação "a informar": entra sem vencimento, e o síndico informa a última vez que foi feita (ou o vencimento, se
  nunca foi feita). A partir daí o sistema calcula o vencimento.
- Antecedência própria em cada obrigação, no lugar dos 30 dias fixos.
- Aviso por e-mail à equipe e ao síndico do prédio na antecedência e no dia do vencimento, uma vez só.

## Fora do escopo

- Obrigações fiscais e trabalhistas mensais (eSocial, DCTFWeb, EFD-Reinf, FGTS). Quem as cumpre é a administradora
  ou o contador, e doze avisos por ano para cada uma só fariam barulho.
- Regras de outras cidades. O catálogo parte de Porto Alegre e do Rio Grande do Sul, que é onde o serviço atende, e
  cada item diz se a exigência é federal, estadual ou municipal.
- Contrato de manutenção mensal do elevador e de outros fornecedores: fica com os contratos da #53.
- Aviso por WhatsApp (marco 4) e lembrete repetido depois de vencido.
- A ficha completa do prédio (número de elevadores, área, ano, endereço) da #53. A lista de equipamentos daqui é o
  começo dela, e a #53 a amplia.

## O que não pode acontecer

- O sistema apresentar como lei algo que é só recomendação, ou com uma periodicidade errada, sem dizer de onde veio.
  Todo item mostra a fonte e o tipo de exigência, e a tela diz que a lista deve ser conferida com o responsável
  técnico do prédio.
- Um prédio receber avisos de outro, ou uma pessoa receber o mesmo aviso duas vezes.
- A data que prova o cumprimento ser editada à mão (regra 5). O síndico informa o dia em que foi feito, e o sistema
  grava quando foi informado.

## Abordagens consideradas

1. **Lista curta de equipamentos agora (escolhida).** Cinco perguntas de sim ou não sobre o prédio, gravadas no
   módulo Building. O catálogo já entra certo desde o primeiro dia, e a #53 amplia a mesma ficha depois.
2. **Todo prédio recebe tudo, e o síndico tira o que não vale.** Mais simples, mas o prédio sem elevador começa com
   obrigações de elevador e precisa escrever um motivo para cada uma que tirar.
3. **Esperar a ficha da #53.** Atrasa os itens que dependem de equipamento.

O Felipe escolheu a 1.

### Como montar a agenda: no cadastro do prédio ou por um botão (decisão minha)

> **Mudou em 22/12/2026, a pedido do Felipe:** os primeiros passos do prédio, no Início, fazem as perguntas de
> equipamento e registram sozinhos o que é lei ou norma (`POST /building/onboarding`). As recomendações continuam por
> este botão. O item mensal do elevador entrou no catálogo, porque a Lei 12.002/2016 de Porto Alegre o exige.

A issue pede que o prédio receba o catálogo ao ser cadastrado (`CondoRegistration.CreateAsync`). Minha proposta é
outra: na tela de prazos, o prédio que ainda não usou o catálogo vê um cartão "Montar a agenda pelo catálogo". Ele
abre uma tela com as perguntas de equipamento e a lista de itens já marcados conforme as respostas, e o síndico
desmarca o que não quer e confirma. Motivos:

- Serve igual para prédio novo e para os que já existem. Pelo cadastro, os prédios do piloto ficariam sem nada.
- No cadastro ninguém respondeu ainda as perguntas de equipamento, então o prédio receberia uma lista errada.
- O cadastro fica no módulo Identity, e as obrigações no módulo Building. Gravar obrigações ali exigiria uma
  interface nova entre os dois módulos só para isso.

O botão continua disponível depois: um item novo do catálogo, ou um equipamento que o prédio passou a ter, aparece
como "ainda não está na agenda". Um item que o síndico cancelou aparece desmarcado, com o motivo do cancelamento, e
pode voltar para a agenda se ele marcar de novo.

### A "lista padrão" que o site já tem (decisão minha)

A tela de prazos já tem uma lista padrão (`web/src/components/features/obligations/StandardList.tsx`) com 12 prazos
em português, gravados pelo título, sem chave e com vencimento obrigatório. O catálogo novo a substitui:

- `StandardList` sai do site, e o catálogo passa a ser a única lista.
- Os dois itens dela que o catálogo não tinha entram como Recomendação: `gate-intercom` (portão e interfone, a cada
  6 meses) e `grease-trap` (caixa de gordura, a cada 6 meses).
- O "AVCB a cada 36 meses" da lista antiga é o nome usado em São Paulo. No Rio Grande do Sul o alvará é o APPCI
  (`fire-permit`, a cada 60 meses).
- A migração liga as obrigações abertas que vieram da lista antiga ao catálogo, preenchendo `CatalogKey` quando o
  título é igual (sem diferença de maiúsculas ou espaços) ao título em português da lista antiga: permit →
  `fire-permit`, insurance → `building-insurance`, elevators → `elevator-ria`, lightning → `lightning`, tanks →
  `water-tank`, extinguishers → `extinguishers`, pests → `pest-control`, assembly → `general-assembly`, hoses → `fire-hoses`,
  gate → `gate-intercom`, pool → `pool`, grease → `grease-trap`. A repetição e o vencimento delas não mudam. Assim,
  quem já usou a lista padrão não vê o cartão de novo nem recebe itens repetidos.

### Título das obrigações do catálogo (decisão minha)

O título é gravado em português no momento em que a obrigação é criada, como acontece hoje com o que o síndico
digita: a obrigação pode ser renomeada e não muda se o texto do catálogo mudar depois. A base legal e o tipo de
exigência não são gravados: são lidos do catálogo pela `CatalogKey`, e assim uma correção da base vale para todos os
prédios.

### Como os avisos saem: tarefa agendada na fila (decisão minha)

A issue fala em "tarefa diária". Uma tarefa diária precisaria ler as obrigações de todos os prédios de uma vez, o que
seria uma nova exceção à regra 2 (o filtro do condomínio não se desliga). Em vez disso, a fila (`queued_jobs`), que
já tem `NextAttemptAt`, ganha a opção de agendar uma tarefa para uma data (`Enqueue(job, notBefore)`). Quando uma
obrigação ganha ou muda de vencimento (ao criar, ao concluir, ao informar a última vez ou ao definir o vencimento), a
mesma transação agenda dois avisos no condomínio dela: um na antecedência e outro no dia. A fila já roda cada tarefa
com o condomínio dela e já tem `ISendOnce`, então nada novo cruza prédios.

Quando o aviso chega a hora, ele confere se a obrigação ainda está aberta, com o mesmo vencimento e a mesma
antecedência. Se não estiver (foi concluída, cancelada ou mudou de data), não faz nada, porque a mudança já agendou
os avisos novos.

## O catálogo

Tipo de exigência: **Lei** (lei, decreto ou norma regulamentadora com força de lei), **Norma** (norma técnica da
ABNT, cobrada pelo Corpo de Bombeiros, pela seguradora ou pelo Código de Defesa do Consumidor) ou **Recomendação**
(prática de mercado, sem periodicidade fixada em lei). Os itens com "conferir" tiveram fonte fraca ou divergente na
pesquisa: a periodicidade é um padrão razoável, que o síndico ajusta.

### Recorrentes

| Chave | Item | A cada | Aviso antes | Depende de | Tipo | Base |
|---|---|---|---|---|---|---|
| `general-assembly` | Assembleia geral ordinária: contas do ano e orçamento | 12 meses | 30 dias | — | Lei | Código Civil, arts. 1.348 (VI, VIII) e 1.350 |
| `building-insurance` | Seguro do prédio contra incêndio e destruição | 12 meses | 30 dias | — | Lei | Código Civil, art. 1.346 |
| `fire-permit` | Alvará dos bombeiros (APPCI): protocolar a renovação | 60 meses | 60 dias | — | Lei | LC 14.376/2013 (RS): validade de 5 anos (2 anos nas ocupações de maior risco); a renovação é pedida com no mínimo 2 meses de antecedência (RTCBMRS 05, Partes 1.1/2016 e 03/2025) |
| `extinguishers` | Extintores: inspeção e recarga | 12 meses | 30 dias | — | Norma | ABNT NBR 12962 |
| `extinguishers-hydrostatic` | Extintores: teste hidrostático | 60 meses | 30 dias | — | Norma | ABNT NBR 12962 |
| `fire-hoses` | Mangueiras de incêndio: inspeção e ensaio hidrostático | 12 meses | 30 dias | — | Norma | ABNT NBR 12779 (conferir: há fonte com inspeção a cada 3 meses) |
| `lightning` | Para-raios (SPDA): inspeção com laudo e ART | 12 meses | 30 dias | — | Norma | ABNT NBR 5419-3 (conferir: o intervalo depende do nível de proteção do prédio) |
| `water-tank` | Caixa d'água: limpeza e desinfecção, por empresa credenciada | 6 meses | 15 dias | — | Lei | Mínimo anual: LC 257/1991 e NT 02/07 da SMS (Porto Alegre) e Portaria SES/RS 1237/2014, que recomenda a cada 6 meses |
| `water-analysis` | Água potável: análise de potabilidade | 6 meses | 15 dias | — | Recomendação | Prática junto com a limpeza da caixa d'água |
| `pest-control` | Controle de pragas (dedetização e desratização), por empresa com alvará de saúde | 6 meses | 15 dias | — | Recomendação | Porto Alegre: Código Municipal de Saúde, LC 395/1996, art. 216 (dever do proprietário, sem prazo fixo) |
| `building-inspection` | Inspeção predial (LTIP) | 60 meses | 60 dias | — | Lei | Porto Alegre: LC 284/1992 e LC 806/2016 (conferir: a periodicidade segue o anexo da lei, pela idade e o tipo do prédio) |
| `maintenance-plan` | Plano de manutenção: revisão anual | 12 meses | 30 dias | — | Norma | ABNT NBR 5674 |
| `elevator-maintenance` | Elevador: vistoria e manutenção preventiva do mês, com o documento assinado | 1 mês | 5 dias | Elevador | Lei | Porto Alegre: Lei 12.002/2016, arts. 6º e 17 (empresa registrada no CREA; o responsável assina o documento do mês) |
| `elevator-ria` | Elevador: relatório de inspeção anual (RIA) da conservadora | 12 meses | 30 dias | Elevador | Recomendação | Sem exigência na Lei 12.002/2016 de Porto Alegre (conferir a ABNT NBR 16083 com a conservadora) |
| `gas-network` | Gás canalizado: inspeção da rede interna | 60 meses | 30 dias | Gás | Recomendação | ABNT NBR 15923 (conferir) |
| `generator` | Gerador: manutenção preventiva | 6 meses | 15 dias | Gerador | Recomendação | Manual do fabricante |
| `pool` | Piscina: análise da água | 1 mês | 5 dias | Piscina | Recomendação | Sem lei estadual encontrada; prática de vigilância sanitária |
| `gate-intercom` | Portão e interfone: manutenção preventiva | 6 meses | 15 dias | — | Recomendação | Vinha da lista padrão antiga |
| `grease-trap` | Caixa de gordura: limpeza | 6 meses | 15 dias | — | Recomendação | Vinha da lista padrão antiga |
| `pgr` | Programa de gerenciamento de riscos (PGR): revisão | 24 meses | 30 dias | Funcionários próprios | Lei | NR-1 |
| `pcmso` | PCMSO: exames periódicos e relatório anual | 12 meses | 30 dias | Funcionários próprios | Lei | NR-7 |

A lista de repetições aceitas (`Obligation.Recurrences`) já tem todos esses valores.

### Instalação (uma vez, para prédio recém-entregue)

Na tela do catálogo, esses itens vêm desmarcados, porque a maioria dos prédios atendidos já existe. Cada um é uma
obrigação sem repetição, que fecha ao ser concluída. O seguro e o APPCI do prédio novo não têm item de instalação: o
síndico usa os itens recorrentes `building-insurance` e `fire-permit` e, como nunca foram feitos, define o vencimento
com "Nunca foi feito". Assim a mesma tarefa não aparece duas vezes.

| Chave | Item | Tipo | Base |
|---|---|---|---|
| `setup-assembly` | Assembleia de instalação: eleição do síndico e aprovação da convenção e do regimento | Lei | Código Civil, arts. 1.333, 1.334 e 1.347 |
| `setup-registry` | Registro da instituição e da convenção no Registro de Imóveis | Lei | Código Civil, arts. 1.332 e 1.333 |
| `setup-cnpj` | Inscrição do condomínio no CNPJ | Lei | Receita Federal (pede a convenção registrada e a ata da eleição) |
| `setup-bank` | Conta bancária em nome do condomínio | Recomendação | — |
| `setup-handover` | Recebimento das áreas comuns: vistoria, manual de uso e manutenção e termo de garantias da construtora | Norma | ABNT NBR 14037 e NBR 17170 |
| `setup-esocial` | Cadastro do empregador no eSocial | Lei | eSocial (só com funcionários próprios) |

## Como fica

### Domínio (módulo Building)

- `Obligation`:
  - `DueDate` passa a ser opcional. Sem vencimento e aberta, a situação é a nova `ObligationState.Pending`
    ("a informar"), que não conta como vencida nem como a vencer.
  - `LeadDays` novo (de 0 a 180, padrão 30), que substitui `DueSoonDays` em `StateAt`.
  - `CatalogKey` novo, opcional: de que item do catálogo a obrigação veio. Uma chave não se repete entre as
    obrigações abertas do prédio.
  - Concluir uma obrigação "a informar" funciona como hoje: grava a conclusão e calcula o próximo vencimento a partir
    do dia informado.
  - `SetDueDate` novo, aceito só enquanto a obrigação está "a informar", para quando ela nunca foi feita.
- `ObligationCompletion.DueDate` passa a ser opcional. A primeira data informada de uma obrigação "a informar" não
  tinha vencimento, então não conta nem como no prazo nem como atrasada.
- `ObligationSummary` ganha a contagem `Pending`.
- `ObligationCatalog`: lista estática do catálogo acima, em `Domain/`. Os títulos e as bases são textos em inglês,
  traduzidos pelo `.resx`, como todo o resto.
- `BuildingProfile`: uma linha por prédio (`ITenantOwned`, `IChangeTracked`), com `HasElevator`, `HasPipedGas`,
  `HasGenerator`, `HasPool` e `HasOwnStaff`. Só a equipe edita.

### Rotas

- `GET /building/profile` e `PUT /building/profile`, com `building:read` e `building:write`.
- `GET /building/obligations/catalog`, com `building:write`: os itens, cada um dizendo se vale para o prédio pelas
  respostas e se já está na agenda.
- `POST /building/obligations/catalog`, com `building:write`: recebe as chaves escolhidas e cria uma obrigação
  "a informar" para cada uma que ainda não está aberta no prédio.
- `PUT /building/obligations/{id}/due-date`, com `building:write`: define o vencimento de uma obrigação
  "a informar".
- `POST /building/obligations` aceita `leadDays` opcional.
- `GET /building/obligations` devolve `pending`, e cada item traz `leadDays`, `catalogKey` e, quando há, a base e o
  tipo de exigência do catálogo.

### Avisos

- `IJobQueue.Enqueue` ganha `notBefore` opcional, que preenche `NextAttemptAt`. O resto da fila não muda.
- Tarefa `ObligationReminder(ObligationId, DueDate, LeadDays, Stage)`, em que `Stage` é `Ahead` ou `Due`.
  - `Ahead` é agendada para as 8h (no horário do condomínio) do dia `DueDate - LeadDays`. Se esse dia já passou e o
    vencimento ainda não, ela sai logo. Se `LeadDays` é 0, não existe `Ahead`.
  - `Due` é agendada para as 8h do dia do vencimento. Se esse dia já passou quando o vencimento é gravado (um APPCI
    feito há seis anos, por exemplo), não se agenda aviso nenhum: a obrigação já aparece como vencida no Início e
    nos prazos, e mandar e-mail de "venceu" na hora faria uma rajada ao montar a agenda dos prédios do piloto.
    (Decisão minha.)
  - Ao rodar, a tarefa confere a obrigação. Se ela estiver fechada, ou com outro vencimento ou outra antecedência,
    não faz nada.
- O e-mail vai para a equipe e o síndico do prédio (`ITeamDirectory`), uma vez por pessoa (`ISendOnce`), como no
  chamado urgente. Sem serviço de e-mail configurado (`MissingEmailSender`, que é o caso de produção hoje), o aviso não
  sai, e o prazo continua aparecendo no site. Isso fica escrito no roadmap junto com o chamado urgente.
- As obrigações que já existem com vencimento ganham os avisos dela numa passagem única, feita pela migração ou na
  primeira vez que a obrigação for salva. **Fica com o construtor** escolher o jeito.

### Site

- Tela de prazos (`web/src/pages/obligations/`):
  - Cartão "Montar a agenda pelo catálogo", enquanto o prédio não tiver nenhuma obrigação vinda do catálogo, e um
    link para o catálogo depois disso.
  - Grupo "A informar" no topo, com as duas ações de cada obrigação: "Informar a última vez" (data e documento,
    usando a conclusão de hoje) e "Nunca foi feito" (define o vencimento).
  - O formulário de nova obrigação ganha "Avisar com quantos dias de antecedência".
  - Cada obrigação do catálogo mostra a base e uma etiqueta Lei, Norma ou Recomendação.
- Tela nova do catálogo (`web/src/pages/obligation-catalog/`), só para a equipe:
  - Primeiro as cinco perguntas sobre o prédio. Elas salvam o perfil e remarcam a lista.
  - Depois os itens em dois grupos, Recorrentes e Instalação, cada um com periodicidade, base e tipo. Os que já
    estão na agenda aparecem sem caixa.
  - Uma frase: "Conferir a lista com o responsável técnico do prédio. Os prazos partem da lei de Porto Alegre e do
    Rio Grande do Sul."
  - Botão "Adicionar à agenda".
- Início e compromissos mostram "a informar" junto com vencidas e a vencer.

```
Prazos do prédio
┌───────────────────────────────────────────────┐
│ Montar a agenda pelo catálogo                 │
│ Laudos, alvarás e manutenções que a lei pede. │
│                         [Ver o catálogo]      │
└───────────────────────────────────────────────┘
A informar (12)
  Alvará dos bombeiros (APPCI)       Lei
  LC 14.376/2013 (RS)  a cada 5 anos
  [Informar a última vez] [Nunca foi feito]
  ...
Vencidas (1) · A vencer (2) · Em dia (5)
```

## Testes (o "pronto quando" da issue, ajustado)

- Domínio: catálogo (cada item com repetição aceita, chave única, antecedência menor que a repetição, itens que
  dependem de equipamento), `StateAt` com `LeadDays` e com "a informar", `SetDueDate` só para "a informar", conclusão
  de uma "a informar". Teste por propriedade: para qualquer vencimento e antecedência, `StateAt` muda de Ok para
  DueSoon exatamente `LeadDays` dias antes.
- Integração: aplicar o catálogo cria as obrigações com o filtro do condomínio, não repete uma chave já aberta, e um
  prédio sem elevador não recebe `elevator-ria` pelas respostas padrão. `BuildingProfile` entra na varredura de
  isolamento (`TenantIsolation`).
- Fila: tarefa com `notBefore` não roda antes da hora (relógio falso).
- Aviso: com relógio falso, sai na antecedência e no dia, uma vez só por pessoa. Não sai se a obrigação foi concluída
  ou mudou de data.
- Site: tela do catálogo e grupo "a informar", com os textos em português.
- Conferido no navegador com um prédio novo e com um prédio que já tem obrigações.

## Deixado para o construtor

- Como dar os avisos às obrigações que já existem (ver acima).
- Os textos exatos em português e o layout fino, dentro das regras do sistema de design.
- O nome das classes novas, desde que siga o vocabulário do `AGENTS.md`, que ganha `BuildingProfile`,
  `ObligationCatalog` e `ObligationReminder`.

## Fontes da pesquisa

- Código Civil, arts. 1.332 a 1.350 (seguro, assembleia, convenção): resumos do SíndicoNet.
- APPCI: LC 14.376/2013 (RS), LC 14.924/2016 (validade de 2 e 5 anos), Decreto 51.803/2014 (protocolo 2 meses antes),
  no site do CBMRS.
- Caixa d'água: documento da Câmara de Porto Alegre que cita a LC 257/1991 e a NT 02/07 da SMS; orientação do DMAE.
- Inspeção predial: LC 284/1992 e LC 806/2016 de Porto Alegre, na carta de serviços da Prefeitura.
- Elevadores: LC 12/1975 de Porto Alegre, arts. 44 a 57, revogados pela LC 788/2016.
- Extintores e mangueiras: NBR 12962 e NBR 12779 (resumos; o texto das normas não foi lido).
- NR-1 e NR-7 para condomínios com funcionários: SíndicoNet.
- Instalação do condomínio: guias do SíndicoNet sobre condomínios novos.
