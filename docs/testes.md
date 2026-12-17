# Testes

| Tipo | Onde | O que confere | Quando roda |
|---|---|---|---|
| Unidade | `tests/Sindico.UnitTests` | Uma regra com exemplos escolhidos | Todo envio |
| Por propriedade (FsCheck) | `tests/Sindico.UnitTests/Properties` | Uma regra para qualquer entrada gerada ao acaso | Todo envio |
| Arquitetura | `tests/Sindico.ArchitectureTests` | Condomínio em toda tabela, módulos isolados, relógio só pelo `TimeProvider`, texto do código em inglês, campo `[Sensitive]` fora de log e de mensagem de erro, resumo XML que descreve em vez de mandar | Todo envio |
| Integração | `tests/Sindico.IntegrationTests` | API real com Postgres em contêiner; a varredura de isolamento (`TenantIsolation/`) chama toda rota da API com a sessão de um prédio e os ids de outro | Todo envio (precisa de Docker) |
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
- Os totais do mês são as somas dos lançamentos não cancelados, e o percentual de comprovantes, quando existe, fica entre 0 e 100.
- Acrescentar lançamentos cancelados não muda nenhum total.
- Uma decisão sem justificativa só é aceita com três orçamentos ou mais e para um orçamento que nenhum outro bate em preço.
- Um nome de arquivo limpo nunca tem pasta nem caractere de controle e cabe no limite; uma chave aceita pela guarda de arquivos nunca sai da pasta raiz.
- A situação de uma obrigação depende só dos dias até o vencimento: vencida antes de hoje, a vencer até 30 dias, em dia depois disso.
- Marcar uma obrigação como feita agenda a próxima para o dia em que foi feita mais a repetição, ou a encerra se acontece uma vez só.
- No resumo, cada obrigação aberta é contada no máximo uma vez entre vencidas e a vencer.
- Só o nome exato de um valor é aceito como categoria, papel ou situação; número em texto nunca.
- As semanas de um mês são inteiras, de segunda a domingo, seguidas, e o mês seguinte começa onde este acaba.
- Uma semana é visitada exatamente quando tem visita; semana que ainda não acabou nunca conta como sem visita; o percentual, quando existe, fica entre 0 e 100.
- Registrar mais uma visita nunca piora o mês.
- A contagem de uma enquete aberta nunca anda por menos de 5 pessoas, e a final conta o último voto de cada unidade uma vez.
- Toda unidade tem quem vote ou aparece como sem votante, ninguém aparece duas vezes e operador de temporada não vota.
- O resultado de uma pesquisa conta cada resposta uma vez, a média fica entre a menor e a maior nota e o percentual de satisfeitos entre 0 e 100.
- No site: para qualquer foto, o tamanho reduzido cabe no limite, nunca cresce e mantém a proporção.
- No site: para qualquer média, o texto é um dígito de 1 a 5, vírgula e uma casa.
- No site: para qualquer tamanho de arquivo, o texto é um número seguido de kB ou MB.
- No site: para qualquer valor em centavos, ler o que é mostrado devolve o mesmo valor; para qualquer texto, o resultado é nulo ou um número inteiro de centavos não negativo.
- No site: para qualquer mês, avançar e voltar o mesmo número de meses devolve o mês.
- No site: para qualquer instante, o texto do prazo sempre diz a hora.
- No site: para qualquer texto digitado, a lista de unidades sai sem vazios e sem repetidos; um intervalo dentro do limite gera todos os números do início ao fim.

## Medições

Em 17/12/2026, com a marca no relatório do mês e a impressão sempre em cores claras, depois das telas de enquete: 1.194 testes de unidade e por propriedade, 16 de arquitetura, 182 de integração e 624 do site. Com a máquina carregada, a primeira rodada de integração falhou ao subir os contêineres e a segunda passou inteira; na primeira rodada do site, 6 telas pesadas passaram de 10 s, passaram sozinhas e a rodada seguinte passou inteira.

Em 16/12/2026, com as telas de enquete e o voto pelo WhatsApp, junto da fila durável e do freio de tentativas no login: 1.180 testes de unidade e por propriedade, 16 de arquitetura, 176 de integração e 612 do site, todos passando; cobertura da API de 98% das linhas e 91,6% dos ramos.

Em 16/12/2026, com a fila durável e a limpeza dos rascunhos vencidos: 1.161 testes de unidade e por propriedade, 16 de arquitetura e 173 de integração, todos passando; cobertura da API de 98% das linhas e 91,6% dos ramos.

Em 16/12/2026, com o freio de tentativas no login: 1.105 testes de unidade e por propriedade, 10 de arquitetura, 165 de integração e 597 do site, todos passando.

Em 16/12/2026, com o chamado urgente: 1.084 testes de unidade e por propriedade, 10 de arquitetura, 158 de integração e 583 do site. Com a máquina carregada, um teste pesado do site por vez estourou os 10 s na suíte inteira e passou sozinho.

Em 16/12/2026, com o gasto da IA por prédio e o cache de uma hora da biblioteca: 1.080 testes de unidade e por propriedade, 10 de arquitetura, 156 de integração e 578 do site. Aqui, com a máquina carregada, o teste da tela de referência (`DesignPage`) passou sozinho e falhou na suíte inteira do site, também com o código da main.

Em 15/12/2026, com a API das enquetes: 1.049 testes de unidade e por propriedade, 10 de arquitetura e 149 de integração, todos passando.

Em 09/12/2026, com a reserva, o cancelamento e o envio de documento pela conversa do WhatsApp: 744 testes de unidade e por propriedade, 10 de arquitetura, 112 de integração e 282 do site, todos passando. O modelo da Anthropic é trocado por um roteiro nos testes; a leitura de verdade só é exercitada com a chave configurada.

A mutação completa da API rodou no CI em 08/12/2026 e deu nota 90,63 (698 trocas testadas), acima da meta de 85. A cobertura da API é conferida a cada envio por `scripts/api-coverage.sh`, com mínimo de 95% de linhas e 90% de ramos; o número exato sai no resumo do CI e não está copiado aqui. Se um mínimo não fechar, escreve-se o teste que falta em vez de baixar o mínimo.

## Mutação

Roda só nas regras (`Domain`, `Sindico.Common`, guarda do condomínio, registro de alterações), porque é lento. Nota mínima para aceitar: 70. Meta: 85. O relatório fica em `StrykerOutput/`.

No site a mutação roda na lógica (`src/lib`, `src/api`, sessão). As telas ficam de fora: as trocas nelas são quase todas classes de CSS e textos, e elas já são cobertas pelos testes de tela.

Num envio, `web/scripts/mutation-changed.mjs` separa as linhas de lógica que mudaram e só elas são testadas; o resultado das outras vem do cache, então a nota continua sendo a da lógica inteira. Se nenhuma linha de lógica mudou, não há nada a testar. Ficam de fora os textos de `infoTopics.ts` e, em `schemas.ts`, o que é montado quando o arquivo carrega: o Stryker só liga a troca depois disso, então os testes quase nunca a veem. Para rodar aqui: `node scripts/mutation-changed.mjs origin/main`, dentro de `web/`.

## Varredura de isolamento entre prédios

`tests/Sindico.IntegrationTests/TenantIsolation` monta dois prédios com dados em todos os módulos e, com a sessão do prédio B, chama cada rota da API com os ids do prédio A. A resposta tem de ser a mesma que para ids que não existem em lugar nenhum (em geral 404), não pode trazer nenhum id nem texto do prédio A, e nenhuma linha ou arquivo do prédio A pode mudar.

As rotas vêm do `EndpointDataSource`: rota nova faz o teste falhar até ganhar uma sonda em `Probes.All` ou um motivo em `Probes.Excused` (só as anônimas e as do administrador ficam de fora). Se a varredura achar um vazamento, corrige-se a rota, nunca a sonda.
