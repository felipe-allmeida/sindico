# Sindico.Finance

**Propósito.** As contas abertas do condomínio: o que entrou e o que saiu em cada mês, o comprovante de cada despesa e, para cada contratação, os orçamentos levantados e o motivo da escolha.

**Limites.**
- O módulo registra; não emite boleto, não paga e não movimenta dinheiro.
- Valor é sempre centavo inteiro (`long`), validado por `Money.Check`.
- Lançamento não tem edição nem exclusão. O errado é cancelado com motivo (`Void`) e sai dos totais.
- Decisão de contratação é final. Com menos de três orçamentos, ou escolhendo um que não é o mais barato, a justificativa é obrigatória (`Procurement.NeedsJustification`).
- Toda leitura pede `finance:read`, que todos os papéis têm. Toda alteração pede `finance:write` (equipe e síndico).
- O tipo de um arquivo vem dos primeiros bytes (`StoredFile.DetectType`), nunca do cabeçalho enviado. Antes de vincular um arquivo a um lançamento ou orçamento, confere-se que ele existe neste condomínio (`FileExistsAsync`).
- Os bytes ficam em `IFileStore`; este módulo guarda só a linha em `finance_files`.

**Arquivos-chave.** `Domain/LedgerEntry.cs`, `Domain/Procurement.cs`, `Domain/StoredFile.cs`, `Endpoints/FinanceResponses.cs`, `Endpoints/{Entries,Procurements,Files}/*`, `Sindico.Common/Files/IFileStore.cs`.
