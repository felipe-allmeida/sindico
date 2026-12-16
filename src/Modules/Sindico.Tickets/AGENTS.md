# Sindico.Tickets

**Propósito.** Os chamados dos moradores, a conversa de cada um e o prazo de resposta da equipe, que é o primeiro compromisso medido do serviço.

**Limites.**
- O prazo (`ResponseDueAt`) é calculado na abertura, em horas úteis, e não muda. A primeira resposta da equipe (`FirstResponseAt`) é marcada uma vez só.
- Resposta da equipe é a mensagem de quem tem `tickets:handle` e não abriu o chamado.
- Quem não tem `tickets:handle` vê só os próprios chamados. O de outra pessoa responde 404, não 403.
- `/tickets/summary` não pede permissão além do login: todo o condomínio vê as contagens do mês, nunca os chamados.
- Mensagem nova em chamado resolvido reabre o chamado.
- Chamado urgente (`Urgent`) nasce da emergência marcada pela conversa; só a equipe (`tickets:handle`) marca e desmarca no site. Ao abrir um urgente, `UrgentAlert` manda e-mail a quem atende chamados naquele prédio (por `ITeamDirectory`) e grava a hora do primeiro aviso (`AlertedAt`) pelo relógio do servidor. Marcar ou desmarcar não manda e-mail nem mexe no prazo ou no aviso. SMS ainda não existe.
- O chamado guarda o id de quem abriu. Nome e unidade vêm de `/members` e `/units`, com as permissões deles.

**Arquivos-chave.** `Domain/Ticket.cs`, `Endpoints/TicketAccess.cs`, `Endpoints/Tickets/*`, `Sindico.Common/Time/BusinessClock.cs`.
