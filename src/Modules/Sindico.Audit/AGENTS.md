# Sindico.Audit

**Propósito.** Dois registros: alterações (quem mudou o quê, campo a campo) e leituras (quem abriu qual dado sensível).

**Limites.**
- O registro de alterações é automático para entidades `IChangeTracked` e grava na mesma operação do banco.
- O registro de leitura é explícito: o endpoint que devolve dado sensível chama `IAccessLog.RecordAsync`.
- Valor de campo `[Sensitive]` nunca entra no registro, só o fato de ter mudado.
- Estas tabelas só recebem inserção. Não há endpoint de edição nem de exclusão.

**Arquivos-chave.** `Infrastructure/ChangeLogInterceptor.cs`, `Infrastructure/AccessLog.cs`.
