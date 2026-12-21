# Sindico.Audit

**Propósito.** Dois registros: alterações (quem mudou o quê, campo a campo) e leituras (quem abriu qual dado sensível).

**Limites.**
- O registro de alterações é automático para entidades `IChangeTracked` e grava na mesma operação do banco.
- O síndico lê as alterações em `/audit/changes` (`ChangeHistory`). Entidade nova `IChangeTracked` entra em `ChangeCatalog`: em `Shown`, com o nome dela, ou em `LeftOut`, com o motivo; um teste falha se faltar. No site, o nome dela e dos campos fica em `web/src/components/features/audit/changeLog.ts`.
- Quem respondeu a uma pesquisa (`SurveyAnswer`) nunca sai do registro: o autor da alteração revelaria a resposta.
- O registro de leitura é explícito: o endpoint que devolve dado sensível chama `IAccessLog.RecordAsync`.
- Valor de campo `[Sensitive]` nunca entra no registro, só o fato de ter mudado.
- Estas tabelas só recebem inserção. Não há endpoint de edição nem de exclusão.

**Arquivos-chave.** `Infrastructure/ChangeLogInterceptor.cs`, `Infrastructure/ChangeHistory.cs`, `Domain/ChangeCatalog.cs`, `Infrastructure/AccessLog.cs`.
