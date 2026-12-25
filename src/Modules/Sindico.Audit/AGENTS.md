# Sindico.Audit

**Propósito.** Dois registros: alterações (quem mudou o quê, campo a campo) e leituras (quem abriu qual dado sensível).

**Limites.**
- O registro de alterações é automático para entidades `IChangeTracked` e grava na mesma operação do banco.
- Cada registro leva, gravados na hora: o nome do item (`Subject`, o dele ou o de quem ele pertence) e o da pessoa de quem trata (`PersonName`), o papel de quem fez (`ActorRole`: o nome do papel, `Admin` para o administrador do serviço, `System` quando ninguém pediu) e o número da ação (`ActionId`, um por pedido, tarefa ou mensagem da conversa, vindo do `AuditContext`). Quem vira conselheiro depois continua morador nos registros antigos. O papel dos acessos é posto pelo mesmo interceptor.
- Registro anterior a essas colunas não tem `ActionId`. A migração enfileira, uma vez por prédio, a tarefa `audit.old_records` (`ChangeNames`), que deduz o nome pelos registros anteriores e dá o papel que a pessoa tem hoje. Ela só preenche o que falta.
- Filtros, busca, total e páginas são do servidor e olham todos os registros: período em dias inteiros do prédio (`from`, `to`), `role`, `entity` e `action` (repetíveis), `q` (quem fez, item, pessoa ou valor) e páginas de 20. A resposta é `{ total, items }`. Tela e frase ficam no site.
- Em `action`, além do que foi gravado (`Added`, `Modified`, `Deleted`), valem `Ended` (removeu ou cancelou: `Deleted`, ou `Modified` que preencheu uma data de fim de `ChangeCatalog.Endings` ou levou uma escolha a `Cancelled`) e `Changed` (`Modified` que não é isso). Data de fim nova entra em `Endings`.
- `q` também acha o valor como a tela escreve: dinheiro com `R$` ou centavos (`R$ 480,50`) e data `dd/MM/aaaa` (`AuditSearch.AsValues`). Nome de escolha (`Em andamento`) e sim/não ainda não.
- Os acessos (`/audit/access-log`, `AccessHistory`) voltam uma linha por pessoa, dado e dia do prédio: a última leitura do dia, com `times`. Total e páginas contam essas linhas.
- Uma ação, uma linha: o que o mesmo pedido fez a várias coisas do mesmo tipo volta como uma linha com `count`, sem nome nem campos. A mesma coisa salva duas vezes no pedido volta com o antes da primeira e o depois da última. `removed` diz que o item foi removido, então ou depois.
- O síndico lê as alterações em `/audit/changes` (`ChangeHistory`). Entidade nova `IChangeTracked` entra em `ChangeCatalog`: em `Shown`, com o nome dela, ou em `LeftOut`, com o motivo; um teste falha se faltar. No site, o nome dela e dos campos fica em `web/src/components/features/audit/changeLog.ts`.
- Quem respondeu a uma pesquisa (`SurveyAnswer`) nunca sai do registro: o autor da alteração revelaria a resposta.
- O registro de leitura é explícito: o endpoint que devolve dado sensível chama `IAccessLog.RecordAsync`.
- Valor de campo `[Sensitive]` nunca entra no registro, só o fato de ter mudado.
- Estas tabelas só recebem inserção. Não há endpoint de edição nem de exclusão. A única escrita depois é a da tarefa dos registros antigos, que nunca troca o que já está gravado.

**Arquivos-chave.** `Infrastructure/ChangeLogInterceptor.cs`, `Infrastructure/ChangeHistory.cs`, `Infrastructure/ChangeNames.cs`, `Infrastructure/AuditSearch.cs`, `Domain/ChangeCatalog.cs`, `Infrastructure/AccessLog.cs`, `Infrastructure/AccessHistory.cs`.
