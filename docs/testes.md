# Testes

| Tipo | Onde | O que confere | Quando roda |
|---|---|---|---|
| Unidade | `tests/Sindico.UnitTests` | Uma regra com exemplos escolhidos | Todo envio |
| Por propriedade (FsCheck) | `tests/Sindico.UnitTests/Properties` | Uma regra para qualquer entrada gerada ao acaso | Todo envio |
| Arquitetura | `tests/Sindico.ArchitectureTests` | Condomínio em toda tabela, módulos isolados, relógio só pelo `TimeProvider`, texto do código em inglês, campo `[Sensitive]` fora de log e de mensagem de erro, resposta com e-mail ou telefone que registra a leitura, resumo XML que descreve em vez de mandar | Todo envio |
| Integração | `tests/Sindico.IntegrationTests` | API real com SQL Server e Azurite em contêiner; a varredura de isolamento (`TenantIsolation/`) chama toda rota da API com a sessão de um prédio e os ids de outro; a varredura de dados pessoais (`PersonalData/`) chama toda rota dentro de um prédio e confere o registro de acessos | Todo envio (precisa de Docker) |
| Site (Vitest) | `web/src/**/*.test.ts(x)`, ao lado do arquivo que cobrem; o que percorre o site inteiro fica em `web/src/test/` | Telas com API falsa, regras de formatação; propriedades com fast-check; texto do código em inglês; telas montadas com os componentes compartilhados (`design.test.ts`) | Todo envio que mexe em `web/` |
| Pacotes com falha de segurança | `scripts/api-dependency-audit.sh`, `pnpm audit --audit-level high` | Nenhum pacote NuGet com falha conhecida; nenhum pacote do site com falha alta ou crítica | Todo envio |
| Mutação na API (Stryker.NET) | `stryker-config.json` | Se os testes percebem trocas no código de regra | Envio: só o que o envio mudou (mudança fora do código da API ou só de tradução, `.resx`, não conta). Segunda-feira: completo |
| Mutação no site (StrykerJS) | `web/stryker.config.mjs` | O mesmo, na lógica do site (`lib`, `api`, sessão) | Envio: só as linhas que o envio mudou, com limite de 10 minutos. Segunda-feira, ou à mão: completo |

## Propriedades já afirmadas

- Um papel nunca tem menos permissões que o papel abaixo.
- Ninguém dá a outra pessoa um papel com mais permissões que o seu.
- Um código de acesso diferente do emitido nunca é aceito; um vencido nunca é aceito.
- Qualquer sequência de tentativas respeita: aceito no máximo uma vez, travado depois de 5 erros.
- Em qualquer ritmo de pedidos, nenhuma janela do freio de tentativas admite mais que o limite, e um pedido só é recusado com a janela cheia.
- Para quaisquer dados de dois condomínios, um não lê nem grava linha do outro.
- Normalizar o bloco ou o número de uma unidade duas vezes dá o mesmo que uma; o resultado não tem minúscula nem espaço sobrando.
- Uma unidade criada sempre tem número e nunca passa do tamanho máximo.
- A ordem dos números de unidade põe o menor antes e é coerente nos dois sentidos.
- Na importação de unidades e pessoas, toda linha volta conferida e na ordem, e fica travada exatamente quando tem um problema que impede gravar.
- Uma linha não travada sempre vira unidade, e pessoa que entra sempre tem e-mail válido.
- Conferir de novo as linhas já conferidas dá o mesmo veredito.
- Qualquer texto lido como CSV dá linhas dentro dos limites, sem linha vazia nem célula com espaço nas pontas.
- Somar horas úteis nunca dá um prazo antes do início nem fora do expediente; as horas úteis entre o início e o prazo são exatamente as somadas.
- Começar mais tarde ou somar mais tempo nunca dá um prazo mais cedo.
- As horas úteis entre instantes se somam por trechos e nunca passam do tempo de relógio.
- O prazo de um chamado nunca muda depois da abertura, e a hora da primeira resposta é marcada no máximo uma vez.
- No resumo do mês, todo chamado aberto cai em exatamente uma das quatro contagens e o percentual, quando existe, fica entre 0 e 100.
- O começo da última mensagem de um chamado cabe no limite, fica em uma linha e começa como a mensagem; a lista nunca volta até depois de hoje.
- Os totais do mês são as somas dos lançamentos não cancelados, e o percentual de comprovantes, quando existe, fica entre 0 e 100.
- Acrescentar lançamentos cancelados não muda nenhum total.
- Uma decisão sem justificativa só é aceita com três orçamentos ou mais e para um orçamento que nenhum outro bate em preço.
- Um nome de arquivo limpo nunca tem pasta nem caractere de controle e cabe no limite; uma chave aceita pela guarda de arquivos nunca sai da pasta raiz.
- A situação de uma obrigação depende só dos dias até o vencimento: vencida antes de hoje, a vencer dentro da antecedência dela (30 dias se não for dita, até 180), em dia depois disso; sem vencimento, ela está a informar e não conta como vencida nem a vencer.
- O aviso de vencimento vai às 8h de Brasília no primeiro dia da antecedência e no dia do vencimento, uma vez por pessoa, e não vai se a obrigação foi concluída, encerrada ou mudou de vencimento antes.
- Marcar uma obrigação como feita agenda a próxima para o dia em que foi feita mais a repetição, ou a encerra se acontece uma vez só.
- No resumo, cada obrigação aberta é contada no máximo uma vez entre vencidas, a vencer e a informar.
- Corrigir uma obrigação é aceito exatamente quando cadastrá-la com os mesmos valores seria, com o mesmo motivo quando recusado; e nunca muda o que foi registrado: o dia, o vencimento da época, se foi no prazo e a última vez.
- Só o nome exato de um valor é aceito como categoria, papel ou situação; número em texto nunca.
- As semanas de um mês são inteiras, de segunda a domingo, seguidas, e o mês seguinte começa onde este acaba.
- Uma semana é visitada exatamente quando tem visita; semana que ainda não acabou nunca conta como sem visita; o percentual, quando existe, fica entre 0 e 100.
- Registrar mais uma visita nunca piora o mês.
- Um instante está no período pedido à auditoria exatamente quando o dia dele, no horário do prédio, é um dos dias do período.
- A contagem de uma enquete aberta nunca anda por menos de 5 pessoas, e a final conta o último voto de cada unidade uma vez.
- Toda unidade tem quem vote ou aparece como sem votante, ninguém aparece duas vezes e operador de temporada não vota.
- O resultado de uma pesquisa conta cada resposta uma vez, a média fica entre a menor e a maior nota e o percentual de satisfeitos entre 0 e 100.
- Todo pedido feito à assistente que terminou é contado exatamente uma vez, pelo resultado e pelo assunto; mensagem que não terminou pedido nenhum nunca é contada, e a ordem não muda a contagem.
- Um resultado só dá lugar a outro resultado do mesmo pedido, e fica sem resultado depois; duas perguntas seguidas são sempre dois pedidos.
- O período anterior termina na véspera do período, sem dia repetido nem dia de fora; tem o mesmo número de dias, ou o mesmo número de meses inteiros quando o período é de meses inteiros.
- Um período lido do endereço nunca termina no futuro, nunca termina antes de começar e nunca passa de um ano; um instante está no período exatamente quando o dia dele, em Brasília, está.
- Uma lista de pessoas é leitura de dados de terceiros exatamente quando tem alguém além de quem lê, por mais vezes que essa pessoa apareça.
- No site: para qualquer foto, o tamanho reduzido cabe no limite, nunca cresce e mantém a proporção.
- No site: para qualquer média, o texto é um dígito de 1 a 5, vírgula e uma casa.
- No site: para qualquer tamanho de arquivo, o texto é um número seguido de kB ou MB.
- No site: para qualquer valor em centavos, ler o que é mostrado devolve o mesmo valor; para qualquer texto, o resultado é nulo ou um número inteiro de centavos não negativo.
- No site: para qualquer mês, avançar e voltar o mesmo número de meses devolve o mês.
- No site: para qualquer instante, o texto do prazo sempre diz a hora.
- No site: para qualquer dia e repetição, informar a última vez de um prazo sem data é recusado se o dia for depois de hoje e, se não for, dá um vencimento depois dele.
- No site: para qualquer texto digitado, a lista de unidades sai sem vazios e sem repetidos; um intervalo dentro do limite gera todos os números do início ao fim.
- No site: para quaisquer filtros da lista de chamados, ler o que foi escrito no endereço devolve os mesmos filtros; limpar não deixa nenhum ligado e mantém a situação, a busca e a ordem.

## Cobertura

A cobertura da API é conferida a cada envio por `scripts/api-coverage.sh`, com mínimo de 95% de linhas e 90% de ramos; a do site, por `pnpm coverage`. O número de cada envio sai no resumo do CI e não é copiado para este arquivo. Se um mínimo não fechar, escreve-se o teste que falta em vez de baixar o mínimo.

## Mutação

Roda só nas regras (`Domain`, `Sindico.Common`, a guarda de arquivos em disco, guarda do condomínio, registro de alterações), porque é lento. Nota mínima para aceitar: 70. Meta: 85. O relatório fica em `StrykerOutput/`.

No site a mutação roda na lógica (`src/lib`, `src/api`, sessão). As telas ficam de fora: as trocas nelas são quase todas classes de CSS e textos, e elas já são cobertas pelos testes de tela.

Num envio, `web/scripts/mutation-changed.mjs` separa as linhas de lógica que mudaram e só elas são testadas; o resultado das outras vem do cache, então a nota continua sendo a da lógica inteira. Se nenhuma linha de lógica mudou, não há nada a testar. Ficam de fora os textos de `infoTopics.ts` e, em `schemas.ts`, o que é montado quando o arquivo carrega: o Stryker só liga a troca depois disso, então os testes quase nunca a veem. Para rodar aqui: `node scripts/mutation-changed.mjs origin/main`, dentro de `web/`.

## Varredura de isolamento entre prédios

`tests/Sindico.IntegrationTests/TenantIsolation` monta dois prédios com dados em todos os módulos e, com a sessão do prédio B, chama cada rota da API com os ids do prédio A. A resposta tem de ser a mesma que para ids que não existem em lugar nenhum (em geral 404), não pode trazer nenhum id nem texto do prédio A, e nenhuma linha ou arquivo do prédio A pode mudar.

As rotas vêm do `EndpointDataSource`: rota nova faz o teste falhar até ganhar uma sonda ou um motivo para ficar de fora (só as anônimas e as do administrador ficam). As sondas ficam em `TenantIsolation/Probes/`, uma classe por área da API (`PollProbes`, `TicketProbes`…), cada uma com a sua lista (`Probes`), os seus motivos (`Excused`) e a sua vez na varredura (`Order`); `Probes.All` e `Probes.Excused` juntam todas por reflexão, então área nova cria a sua classe e não mexe em lista nenhuma. Se a varredura achar um vazamento, corrige-se a rota, nunca a sonda.

## Varredura de dados pessoais

`tests/Sindico.IntegrationTests/PersonalData/PersonalDataSweepTests.cs` monta um prédio com pessoas e funcionários com e-mail e telefone e manda, com a sessão do próprio prédio, os mesmos pedidos da varredura de isolamento (`Probes.All`), primeiro as leituras. Se a resposta traz o e-mail ou o telefone de alguém que não é quem pediu, e que não estava no próprio pedido, o registro de acessos tem de ganhar exatamente uma linha, em nome de quem pediu.

Como os pedidos vêm de `Probes.All`, rota nova entra sozinha. Uma resposta que leva contato sem registrar só passa com um motivo em `PersonalDataSweepTests.Excused`; se a varredura achar uma, corrige-se a rota.
