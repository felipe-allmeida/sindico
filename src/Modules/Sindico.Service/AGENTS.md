# Sindico.Service

**Propósito.** As duas provas do serviço que não saem de outro módulo: a presença do síndico no prédio (visita semanal com fotos) e o que os moradores acham da gestão (pesquisa de satisfação).

**Limites.**
- O estado de cada semana e o percentual do mês nunca são gravados: `VisitSummary.Of` calcula na leitura, com o dia vindo de `CondoCalendar`.
- A semana vai de segunda a domingo e pertence ao mês da sua segunda-feira. Semana anterior à primeira visita do condomínio não é julgada.
- Visita não se edita nem se apaga: a errada é cancelada com motivo (`Void`) e deixa de contar. O dia não pode ser futuro; a hora do registro vem do servidor.
- Foto de visita é só imagem (JPEG, PNG, WebP), reconhecida pelos primeiros bytes (`FileRules.DetectType`), até 8 por visita. Os bytes ficam em `IFileStore`.
- Uma pesquisa aberta por vez em cada condomínio. Uma resposta por pessoa, que pode ser trocada enquanto a pesquisa está aberta (`Survey.Answer`).
- Quem tem `service:write` não responde a pesquisa (`AnswerSurvey` recusa com `service.team_does_not_answer`).
- Nenhuma rota devolve quem deu uma resposta. `ListSurveyComments` ordena por nota e texto, nunca por hora. `SurveyAnswer.Comment` é `[Sensitive]`.
- O resultado parcial de uma pesquisa aberta só vai para a equipe (`SurveyResponse.From`).
- Toda leitura pede `service:read`, que todos os papéis têm. Registrar visita e abrir ou encerrar pesquisa pede `service:write` (equipe e síndico).
- O painel de compromissos é uma tela do site que chama as rotas de cada módulo; este módulo não lê chamados, contas nem obrigações.

**Arquivos-chave.** `Domain/Visit.cs` (inclui `VisitSummary`), `Domain/Survey.cs` (inclui `SurveyResult`), `Endpoints/ServiceResponses.cs`, `Endpoints/{Visits,Surveys}/*`, `web/src/pages/{VisitsPage,SurveyPage,CommitmentsPage}.tsx`.
