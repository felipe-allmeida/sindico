# Sindico.Conversation

**Propósito.** A conversa com as pessoas fora do site. Hoje o canal é o WhatsApp (Cloud API da Meta) e a conversa é um menu numerado: abrir chamado, meus chamados e avisos.

**Limites.**
- O motor (`Infrastructure/ConversationEngine.cs`) não conhece o canal: recebe um número e um texto e devolve as respostas. O webhook da Meta e o simulador do administrador chamam a mesma coisa (`IConversation`).
- Número que não está no cadastro de nenhum prédio recebe uma resposta fixa. Nada do prédio sai antes de a pessoa ser reconhecida.
- Este módulo não lê tabelas de outros módulos. Pede por interfaces de `Sindico.Common`: `IPhoneDirectory` (quem é o número), `IRequestDesk` (chamados), `INoticeBoard` (avisos). Cada ação confere a permissão do papel da pessoa.
- Cada mensagem roda no próprio escopo, porque o motor define o prédio daquele escopo.
- O `POST /webhooks/meta` é anônimo e só aceita corpo assinado com a chave secreta do app. Sem a chave configurada, recusa tudo. Depois da assinatura válida responde sempre 200, para a Meta não reenviar a chamada inteira.
- Não se guarda nem se escreve no registro o texto das mensagens nem o número. `ChatSession` guarda só o passo, o prédio escolhido e a categoria; `InboundMessage` guarda só o identificador da mensagem.
- `ChatSession` e `InboundMessage` não pertencem a um prédio (estão em `GlobalEntities` do teste de arquitetura): a conversa existe antes da escolha do prédio.
- Os textos enviados ficam em `Replies.cs`, em inglês, com a tradução em `Resources/Replies.pt-BR.resx`. Um teste falha se faltar ou sobrar tradução.

**Arquivos-chave.** `Infrastructure/ConversationEngine.cs` (os passos), `Infrastructure/Meta.cs` (assinatura, leitura da chamada e envio), `Endpoints/Webhooks/*`, `Domain/ChatSession.cs`, `Replies.cs`.
