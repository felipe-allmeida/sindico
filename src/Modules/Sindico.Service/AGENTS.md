# Sindico.Service

**Propósito.** As duas provas do serviço que não saem de outro módulo: a presença do síndico no prédio (visita semanal com fotos) e o que os moradores acham da gestão (pesquisa de satisfação).

**Limites.**
- O contrato do prédio é uma lista: cinco compromissos medidos (`ServiceContract`, cada um ligado ou não, com seu número) e até 10 escritos pelo síndico (`CustomCommitment`), marcados mês a mês (`CommitmentMark`). Um por condomínio; sem linha, vale `ContractTerms.Default`. Tickets e Finance leem só `IServiceTerms` (`Infrastructure/ServiceTermsReader.cs`), nunca a entidade. Só `contract:write` (síndico) altera ou marca. Compromisso escrito nunca é apagado, só retirado (`RemovedAt`). A avaliação das visitas (`VisitSummary.Of`) recebe número e período do contrato.
- A marca do relatório (`ServiceBrand`, uma por condomínio) é o nome de quem presta o serviço e um logotipo (JPEG, PNG ou WebP por `FileRules`, bytes em `IFileStore`). Todos leem com `service:read`; só `contract:write` (síndico) altera. Cada logotipo enviado ganha id novo, e só o logotipo em uso é lido.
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

**Arquivos-chave.** `Domain/Visit.cs` (inclui `VisitSummary`), `Domain/Survey.cs` (inclui `SurveyResult`), `Domain/ServiceBrand.cs`, `Endpoints/ServiceResponses.cs`, `Endpoints/{Visits,Surveys,Brand}/*`, `web/src/pages/{VisitsPage,SurveyPage,CommitmentsPage}.tsx`.
