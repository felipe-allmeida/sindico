# Sindico.Finance

**Propósito.** As contas abertas do condomínio: o que entrou e o que saiu em cada mês, o comprovante de cada despesa e, para cada contratação, os orçamentos levantados e o motivo da escolha. Também traz o extrato da administradora por arquivo, resume o mês, aponta o que foge do normal e mostra saldo, fundos e inadimplência por conta.

**Limites.**
- O módulo registra; não emite boleto, não paga e não movimenta dinheiro.
- Valor é sempre centavo inteiro (`long`), validado por `Money.Check`.
- Lançamento não tem edição nem exclusão. O errado é cancelado com motivo (`Void`) e sai dos totais.
- Decisão de contratação é final. Com menos de três orçamentos, ou escolhendo um que não é o mais barato, a justificativa é obrigatória (`Procurement.NeedsJustification`).
- Toda leitura pede `finance:read`, que todos os papéis têm. Toda alteração pede `finance:write` (equipe e síndico).
- O tipo de um arquivo vem dos primeiros bytes (`StoredFile.DetectType`), nunca do cabeçalho enviado. Antes de vincular um arquivo a um lançamento ou orçamento, confere-se que ele existe neste condomínio (`FileExistsAsync`).
- Os bytes ficam em `IFileStore`; este módulo guarda só a linha em `finance_files`.
- **Importação de extrato.** A prévia e a confirmação montam o mesmo plano (`ImportPlan`) a partir do mesmo arquivo; nada é guardado entre as duas. Cada linha ganha uma chave (`LedgerEntry.ImportKey`: conta, dia, tipo, valor, descrição e a posição entre as linhas iguais), única no condomínio: reenviar o arquivo, ou outro que cubra os mesmos dias, não repete lançamento, e duas linhas iguais no mesmo arquivo continuam sendo dois lançamentos. O arquivo do extrato não é guardado.
- **Leitor por formato.** Cada formato é um `IStatementReader`. Em `Infrastructure/AdministratorReaders.cs` ficam os dois formatos reais da administradora do prédio piloto: o Excel de cinco abas do painel (`PanelSheetReader`) e o balancete em PDF (`BalanceSheetPdfReader`). Em `Infrastructure/StatementReaders.cs` fica a planilha simples de uma aba. Ver `docs/exemplos-extrato/LEIA-ME.md`. Extrato real nunca entra no repositório; os exemplos são inventados por `tests/Sindico.UnitTests/Support/AdministratorFiles.cs`.
- **Conferência do arquivo.** Se os lançamentos lidos não somam os totais que o próprio arquivo declara (`ParsedStatement.AddsUp`), nada é importado. O saldo inicial do arquivo é comparado com o saldo final do mês anterior já importado; a diferença aparece como aviso e não bloqueia.
- **Livros.** A administradora tem mais de um livro por conta. Da conta corrente os lançamentos entram; do fundo de reserva só o saldo é guardado (`StatementBook.ReserveFund`, importação com zero lançamentos); os demais livros são recusados.
- **Rubrica.** `LedgerEntry.Bill` é o nome com que a administradora soma a despesa ("ENERGIA ELETRICA"). É por ela que um mês é comparado com outro; sem ela vale a descrição sem números.
- **Pagamento de unidade.** `LedgerEntry.Unit` marca o recebimento de uma unidade. Só quem tem `finance:write` lê esses lançamentos um a um; os demais recebem contagem e soma por conta (`GetStatement`), já dentro dos totais. Nomes de quem exportou, do assessor e do síndico não são lidos do arquivo.
- **Saldo, fundos e inadimplência** são só o que o arquivo informa (`StatementImport`, lido por `AccountPosition`). Número que o extrato não traz fica vazio, nunca zero. O sistema não calcula saldo.
- **Competência.** `LedgerEntry.CompetenceMonth` vem do extrato; lançamento digitado não tem.
- **Apontamentos** (`Anomalies`) são contas simples sobre os lançamentos, refeitas a cada leitura e nunca guardadas: pagamento em dobro, despesa acima da média dos meses anteriores (um mês anterior já basta), peça em nota de manutenção e despesa fora do mês de competência. Nenhum extrato vai para um modelo de IA. Só fica guardado o que a equipe disse (`FindingReview`, um por apontamento). Só quem tem `finance:write` lê os apontamentos.
- Resumo, painel e apontamentos respeitam a mesma regra de contas do extrato: quem não registra as contas lê a geral e as das próprias partes.

**Arquivos-chave.** `Domain/LedgerEntry.cs`, `Domain/StatementImport.cs`, `Domain/Finding.cs`, `Domain/Procurement.cs`, `Domain/StoredFile.cs`, `Infrastructure/StatementReaders.cs`, `Infrastructure/AdministratorReaders.cs`, `Endpoints/FinanceResponses.cs`, `Endpoints/{Entries,Imports,Overview,Procurements,Files}/*`, `Sindico.Common/Files/IFileStore.cs`.
