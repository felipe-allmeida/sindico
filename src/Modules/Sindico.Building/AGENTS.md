# Sindico.Building

**Propósito.** O que o prédio precisa manter em dia e o que todos precisam saber: as obrigações com vencimento (alvará, laudo, seguro, manutenção, assembleia), os avisos da equipe e os documentos do condomínio.

**Limites.**
- A situação de uma obrigação (em dia, a vencer, vencida, encerrada) nunca é gravada: `Obligation.StateAt(today)` calcula na leitura, com o dia vindo de `CondoCalendar`.
- Marcar como feita (`Complete`) agenda o próximo vencimento para o dia em que foi feita mais a repetição; a que acontece uma vez só é encerrada. O dia não pode ser futuro.
- Obrigação não se apaga: a que deixa de valer é encerrada com motivo (`Cancel`).
- Aviso não se edita depois de publicado, só se retira (`Withdraw`). A hora da publicação vem do servidor.
- Documento removido e aviso retirado somem das listas e continuam no banco.
- O comprovante de uma obrigação é um `Document` deste condomínio; `CompleteObligation` confere que ele existe antes de vincular.
- O tipo do arquivo vem dos primeiros bytes (`FileRules.DetectType`), nunca do cabeçalho enviado. Os bytes ficam em `IFileStore`.
- Toda leitura pede `building:read`, que todos os papéis têm. Toda alteração pede `building:write` (equipe e síndico).
- O módulo não envia e-mail nem mensagem.

**Arquivos-chave.** `Domain/Obligation.cs`, `Domain/Notice.cs`, `Domain/Document.cs`, `Endpoints/BuildingResponses.cs`, `Endpoints/{Obligations,Notices,Documents}/*`, `Sindico.Common/Files/FileRules.cs`.

**Documentos que respondem perguntas.** Um documento marcado com `UseInAnswers` tem o texto lido em segundo plano (`Infrastructure/DocumentReading.cs`): página de PDF que já traz texto é lida direto; página escaneada vai ao `IDocumentTranscriber` de quatro em quatro. O texto fica em `DocumentText`, separado, para a lista de documentos nunca carregá-lo. A fila é em memória: documento que ficou em `Waiting` depois de uma reinicialização volta à fila por `PUT /building/documents/{id}/answers`. Documentos aceitam até 60 MB (`Document.MaxSize`); os outros arquivos seguem em 10 MB.

**Áreas comuns.** `CommonArea` guarda o que a convenção deixa para a administração: horário (texto livre, como a equipe diria ao morador), capacidade, se precisa de reserva e regras. `GET/POST /building/areas`, `PUT /building/areas/{id}` e `PUT /building/areas/{id}/remove`. A conversa lê as áreas por `IBuildingKnowledge.AreasAsync` e responde perguntas com elas, junto com os documentos. Cada área leva até 6 fotos (`AreaPhoto`, só JPG, PNG ou WebP, reconhecidos pelos primeiros bytes): `POST /building/areas/{id}/photos` (formulário, campo `files`), `DELETE /building/areas/{id}/photos/{photoId}` e `GET .../photos/{photoId}/file`. Remover a foto apaga a linha; o arquivo fica no armazenamento. As fotos seguem para a conversa em `AreaLine.Files`. A reserva ainda não existe; quando existir, parte deste cadastro.
