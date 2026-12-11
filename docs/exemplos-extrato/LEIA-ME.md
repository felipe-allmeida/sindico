# Extratos de exemplo

Arquivos **inventados** para demonstrar e testar a importação do extrato da administradora. Prédio, fornecedores, unidades e valores são fictícios. Nenhum extrato real fica no repositório.

Eles seguem os dois formatos reais que a administradora do prédio piloto entrega:

| Formato | De onde vem | Leitor |
|---|---|---|
| Excel (`.xlsx`) com cinco abas | Painel da administradora, "Extrato por conta", botão "Exportar para Excel". Um arquivo por conta, por livro (conta corrente, fundo de reserva) e por mês | `PanelSheetReader` |
| PDF de balancete | Prestação de contas fechada do mês, um arquivo por conta | `BalanceSheetPdfReader` |

Os dois leitores ficam em `src/Modules/Sindico.Finance/Infrastructure/AdministratorReaders.cs`.

## Os arquivos

| Arquivo | Conta na tela | O que mostra |
|---|---|---|
| `exemplo_residencial_conta-corrente_2026-10.xlsx` | Residencial | Mês de referência para as comparações |
| `exemplo_residencial_conta-corrente_2026-11.xlsx` | Residencial | Energia paga duas vezes (e por isso muito acima de outubro), peça cobrada dentro da manutenção do elevador, água de outubro paga em novembro, cota e multa de uma unidade em atraso |
| `exemplo_residencial_conta-corrente_2026-12.xlsx` | Residencial | Mês em andamento, com poucos lançamentos |
| `exemplo_residencial_fundo-de-reserva_2026-11.xlsx` | Residencial | Fundo de reserva: só o saldo é guardado |
| `exemplo_geral_balancete_2025-12.pdf` | Geral | Balancete em PDF, saldo negativo |
| `exemplo_geral_balancete_2026-01.pdf` | Geral | O valor do síndico profissional dobra em relação a dezembro; a tabela quebra de página no meio |

Importe na ordem dos meses: a tela confere se o saldo inicial de um arquivo bate com o saldo final do mês anterior.

Os arquivos são gerados por `tests/Sindico.UnitTests/Support/AdministratorFiles.cs`. Para gerar de novo depois de mudar os exemplos, rode os testes de unidade com a variável `SINDICO_WRITE_SAMPLES=1`. O teste `SampleStatementsTests` garante que os arquivos da pasta continuam legíveis e apontam o que a tabela acima diz.

## O que o sistema lê de cada formato

**Excel do painel**

- Aba "Informações gerais": nome da conta, livro ("Nome do bloco") e competência. O campo "Usuário" (quem exportou) não é lido.
- Aba "Lançamentos": data, descrição, débito, crédito e saldo. A linha "SALDO MES ANTERIOR" vira o saldo inicial; "TOTAL" e "SALDO FINAL" viram os totais e o saldo final.
- Abas "Resumo das despesas" e "Resumo de receitas": os nomes das rubricas (por exemplo "ENERGIA ELETRICA"). Cada lançamento guarda a rubrica com que a descrição começa; é por ela que um mês é comparado com outro.
- Aba "Controle": a linha "Total de Inadimplência" vira a inadimplência do painel.

**PDF de balancete**

- Título ("EXTRATO ...") e "COMPETÊNCIA: MM/AAAA".
- Seção "Extrato: CONTA CORRENTE", inclusive quando continua em outra página e quando a descrição ocupa duas linhas. Débito ou crédito sai de como o saldo andou de uma linha para a outra.
- Seções "Resumo de despesas" e "Resumo de receitas": as rubricas.
- Seção "Controle de DOCs": "Doc´s em Aberto" vira a inadimplência.
- Os nomes do assessor e do síndico não são lidos.

**Nos dois**

- A competência de cada lançamento vem da descrição ("10/2026", "OUT/26"). Sem mês na descrição, o lançamento fica sem competência.
- Recebimento de uma unidade ("CONDOMINIO AP 101 (RES)-11/2026") guarda a unidade. Só quem cuida das contas vê esses lançamentos um a um; os demais veem a soma.
- Se a soma dos lançamentos lidos não fecha com os totais do próprio arquivo, nada é importado.
- Livro que não é conta corrente nem fundo de reserva (por exemplo "FUNDO ENXOVAL" ou os repasses) é recusado com aviso.

## Planilha simples

Além dos dois formatos acima, o sistema lê uma planilha de uma aba só, com uma linha de títulos (`Data`, `Histórico` ou `Descrição`, `Crédito` e `Débito` ou `Valor`, e opcionalmente `Fornecedor` e `Competência`), uma linha `Conta` acima e linhas `Saldo final`, `Fundo de reserva`, `Fundo de eventos` e `Inadimplência` abaixo. Serve para um prédio cuja administradora não exporta nenhum dos formatos acima (`SheetStatementReader`).
