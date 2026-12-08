# Sindico.Conversation

**Propósito.** A conversa com as pessoas fora do site. Hoje o canal é o WhatsApp (Cloud API da Meta) e a conversa é em texto livre, lido pelo modelo, para abrir chamado, ver os próprios chamados e os avisos. O menu numerado só aparece quando o modelo está desligado (sem chave da Anthropic) ou falha ao ler a mensagem (sem crédito, fora do ar). O módulo também envia os avisos publicados, com os arquivos.

**Limites.**
- O motor (`Infrastructure/ConversationEngine.cs`) não conhece o canal: recebe um número e um texto e devolve as respostas. O webhook da Meta e o simulador do administrador chamam a mesma coisa (`IConversation`).
- Número que não está no cadastro de nenhum prédio recebe uma resposta fixa. Nada do prédio sai antes de a pessoa ser reconhecida.
- Este módulo não lê tabelas de outros módulos. Pede por interfaces de `Sindico.Common`: `IPhoneDirectory` (quem é o número), `IRequestDesk` (chamados), `INoticeBoard` (avisos). Cada ação confere a permissão do papel da pessoa.
- Cada mensagem roda no próprio escopo, porque o motor define o prédio daquele escopo.
- O `POST /webhooks/meta` é anônimo e só aceita corpo assinado com a chave secreta do app. Sem a chave configurada, recusa tudo. Depois da assinatura válida responde sempre 200, para a Meta não reenviar a chamada inteira.
- Não se escreve no registro o texto das mensagens nem o número. `ChatSession` guarda o passo, o prédio escolhido, a categoria e, como única exceção de texto, o rascunho de um pedido ainda não aberto (`Draft`), apagado ao abrir o chamado, ao voltar ao menu e depois de 30 minutos parado. `InboundMessage` guarda só o identificador da mensagem.
- Texto livre é lido por `IMessageInterpreter` (`Infrastructure/Interpreter.cs`, Claude). Ele só classifica: nada do que o modelo escreve vai para a pessoa como fato, e categoria, assunto e pergunta são cortados e conferidos antes de usar. Ao modelo vão só o texto, o rascunho, o assunto do chamado recente e as categorias; nunca nome, telefone ou prédio. Qualquer falha mostra o menu numerado naquela resposta; com o modelo funcionando o menu e a dica "Responda 0" nunca são mostrados, embora os números continuem aceitos. A conversa começa dizendo que quem responde é uma inteligência artificial, e isso só conta como dito (`ChatSession.IntroducedAt`, via `IConversation.IntroducedAsync`) quando a Meta aceita o envio; até lá toda resposta repete o aviso.
- Pergunta sobre o prédio é respondida por `IQuestionAnswerer` (`Infrastructure/Knowledge.cs`) só a partir dos documentos marcados para isso (`IBuildingKnowledge`, do módulo do prédio). É a única resposta em que o texto do modelo vai para a pessoa: ele responde só com o que está nos documentos, cita de onde tirou, e a resposta é cortada em 1500 caracteres. Sem documento, sem resposta nos documentos ou com falha, a conversa oferece abrir um chamado, como antes. `ClaudeTranscriber` transcreve páginas escaneadas para o módulo do prédio (`IDocumentTranscriber`), com o modelo de `Anthropic:ReadingModel`.
- Com o modelo ligado, a primeira resposta de toda conversa (primeira mensagem, ou depois de 30 minutos parada) é o aviso de que quem responde é uma inteligência artificial. Não tire nem condicione essa frase.
- Arquivo recebido passa pelas regras de `FileRules` antes de ser guardado. O que chega antes do chamado fica em `DraftFile` e entra no chamado com o mesmo identificador.
- `ChatSession` e `InboundMessage` não pertencem a um prédio (estão em `GlobalEntities` do teste de arquitetura): a conversa existe antes da escolha do prédio.
- Os textos enviados ficam em `Replies.cs`, em inglês, com a tradução em `Resources/Replies.pt-BR.resx`. Um teste falha se faltar ou sobrar tradução.

- Aviso publicado é enviado em segundo plano (`Infrastructure/NoticeAnnouncer.cs`). Texto livre só para quem escreveu nas últimas 23 horas; os outros ficam com o aviso em espera (`PendingNotice`, sem texto) e recebem só o modelo aprovado. Do envio ficam contagens, não quem recebeu.
- `ChatSession.Address` guarda o número como o canal informou, porque é essa forma que o canal aceita para responder.

**Arquivos-chave.** `Infrastructure/ConversationEngine.cs` (os passos), `Infrastructure/Meta.cs` (assinatura, leitura da chamada e envio), `Infrastructure/NoticeAnnouncer.cs` (envio de avisos), `Endpoints/Webhooks/*`, `Domain/ChatSession.cs`, `Replies.cs`.
