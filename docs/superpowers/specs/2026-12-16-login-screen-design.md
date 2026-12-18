# Tela de login dividida, senha por convite, Apple e Facebook

Data: 2026-12-16. Mock aprovado: `.superpowers/mock/login.html` (fora do git; descrito abaixo para quem não o tiver).

## Por quê

A tela de login de hoje (`web/src/pages/login/LoginPage.tsx`) é um cartão pequeno no meio da página, e o Felipe a acha simples demais para o produto. Além disso, em produção só o Google funciona: o código por e-mail precisa de um provedor de e-mail, que não temos. Quem não tem conta Google não tem como entrar.

O objetivo é uma tela com cara de produto, que ensine algo sobre o sistema enquanto a pessoa entra, e que ofereça os jeitos de entrar que as pessoas esperam: e-mail e senha, Google, Apple e Facebook.

## Objetivos

- Tela dividida: o login à esquerda e, à direita, uma ilustração com dicas do que se faz no sistema.
- Entrar com e-mail e senha.
- Entrar com Google (já existe), Apple e Facebook. Cada botão só aparece quando o servidor tem as chaves daquele provedor.
- "Esqueci a senha" visível e desativado, com uma explicação.
- A primeira senha é criada pela própria pessoa, por um link de convite que a equipe do prédio gera e entrega.
- A pessoa troca a senha (ou cria uma, se só entrava pelo Google) em Minha conta.

## Fora do escopo (por enquanto)

- Morador cadastrar outro morador, inquilino, temporada (Airbnb) e visitantes. O Felipe deixou isso para depois. O convite deste trabalho deve servir de base para isso.
- "Esqueci a senha" funcionando. Fica desativado até haver provedor de e-mail. Possível caminho futuro: código pelo WhatsApp (o sistema já manda modelos aprovados pela Meta, ver `NoticeAnnouncer`).
- Cadastro aberto. Ninguém se cadastra sozinho: só entra quem a equipe cadastrou (regra que já vale hoje para o Google e o código).

## O que seria um fracasso mesmo funcionando

- Qualquer pessoa conseguir criar senha para um e-mail cadastrado só por conhecê-lo (tomar a conta de um vizinho).
- A equipe de um prédio conseguir tomar a conta de uma pessoa em **outro** prédio.
- Uma dica falar de uma tela desligada no piloto, ou um texto genérico de marketing no lugar das dicas (o Felipe recusou um "O prédio em dia, e todo mundo vendo").
- O site em produção mostrar um botão de provedor que não está configurado.

## Caminhos considerados

**Para a tela:** cartão centralizado (o de hoje) ou tela dividida com imagem. A dividida foi escolhida pelo Felipe e aprovada no mock.

**Para o texto do lado da imagem:** frase fixa com pontos de venda (recusada como genérica) ou dicas que mudam, no estilo das telas de carregamento de jogos (GTA, God of War). Escolhidas as dicas.

**Para a primeira senha** (sem provedor de e-mail):

1. Senha provisória gerada pelo síndico, trocada no primeiro acesso. Simples, mas o síndico conhece a senha e precisa repassá-la.
2. Código pelo WhatsApp. Também resolveria o "Esqueci a senha", mas precisa de um modelo de autenticação aprovado pela Meta, e o celular é opcional no cadastro.
3. Senha só para quem já entrou pelo Google, Apple ou Facebook. Deixa de fora justamente quem não tem essas contas.
4. **Link de convite (escolhido).** Quem cadastra gera um link de uso único, válido por alguns dias, e o entrega à pessoa (normalmente pelo WhatsApp dele mesmo). A pessoa abre o link e cria a senha. Ninguém além dela conhece a senha, não depende de e-mail nem da Meta, e encaixa na regra do Felipe de que só entra quem foi pré-cadastrado pela equipe.

## A tela de login

Rota `/login` (a mesma de hoje). Deixa de usar o `PublicLayout` (cabeçalho escuro e rodapé) e passa a ter a própria moldura, que ocupa a tela inteira.

**Computador (a partir de `md`):** duas colunas, a do login com cerca de 45% da largura e fundo `background.paper`, a da imagem com o resto.

Coluna do login, de cima para baixo:
- "Síndico" no alto, como link para `/` (a página de apresentação).
- No meio, com largura máxima de cerca de 380px:
  - "Painel do condomínio" (sobretítulo, cor `primary.main`), "Entrar no painel" (título) e "Use o e-mail cadastrado no seu prédio."
  - Os botões dos provedores, um embaixo do outro, largura total, cantos redondos: "Entrar com Google", "Entrar com Apple" (branco com contorno e texto pretos, um dos estilos da Apple, para a tela ter uma só ação cheia; no tema escuro, branco) e "Entrar com Facebook". Só os configurados aparecem.
  - Separador "ou com e-mail e senha" (só se houver ao menos um provedor).
  - Campo E-mail, campo Senha com botão de mostrar e ocultar. Na linha do rótulo da senha, à direita, "Esqueci a senha", apagado e não clicável; ao passar o mouse ou focar, explica: "Em breve. Por enquanto, peça à equipe do prédio um novo link de acesso."
  - Botão "Entrar".
  - "Ainda não tem acesso? Fale com a equipe do seu prédio."
  - Quando o servidor tem e-mail configurado (`emailCode` em `/auth/options`), um link discreto "Receber um código por e-mail" leva ao fluxo de código de hoje. Em produção ele não aparece; em desenvolvimento continua servindo à skill `sindico-verify`.
- "O Síndico é um serviço da PampaDevs." no pé.

Coluna da imagem: ilustração de prédios ao entardecer, em SVG, com as cores do tema (as cores do `rail` e do `primary`), e um degradê escuro embaixo, onde ficam as dicas. Não é foto: assim não há questão de direito de uso e ela se ajusta ao tema escuro. Se aparecer uma foto boa, troca-se só a imagem.

**Celular:** a imagem vira uma faixa de cerca de 170px no topo, só com a dica (sem barra e sem "Próxima dica"), e o login vem logo abaixo.

Os passos que já existem continuam na coluna do login, no lugar do formulário: a escolha do condomínio (`CondoStep`) para quem tem vários e o código por e-mail (`CodeStep`).

### Dicas

- Cada dica tem um selo "Dica", o nome da tela onde aquilo se faz ("em Avisos") e uma frase curta.
- Cada vez que a tela abre, começa numa dica sorteada. Enquanto a tela está aberta, passa para a próxima a cada 9 segundos, com uma barra fina que enche como barra de carregamento, e "Próxima dica ›" pula na hora.
- Com `prefers-reduced-motion`, as dicas não giram sozinhas e não há transição; "Próxima dica" continua.
- A frase fica numa região `aria-live="polite"`.
- Uma dica pertence a uma tela. Se a tela tiver `feature` em `routes.tsx` e ela estiver desligada em `features.ts`, a dica não entra no sorteio.
- Os textos (em inglês no código, em português na localização):
  - Avisos: Um aviso publicado em Avisos chega no WhatsApp de cada morador cadastrado.
  - Informações: O que está escrito em Informações é o que a assistente do WhatsApp responde quando um morador pergunta.
  - Reservas: Quando duas unidades pedem o salão no mesmo dia, um sorteio decide e todos ficam sabendo pelo WhatsApp.
  - Documentos (feature `documents`): Guarde a convenção e o regimento em Documentos: a assistente do WhatsApp responde a partir deles.
  - Contas (feature `accounts`): Importe o extrato da administradora em Contas e o painel aponta o que foge do comum no mês.
  - Chamados: Um chamado aberto pelo WhatsApp aparece em Chamados com o prazo de resposta já correndo.
  - Conversas: Em Conversas, a equipe lê o que perguntaram à assistente e o que ela respondeu.
  - Unidades: Cadastre todas as unidades e moradores de uma vez enviando uma planilha em Unidades.

## Senha

- A senha é da pessoa (`User`), não do vínculo: a mesma em todos os condomínios dela, como o nome.
- Guardada só como hash, com o `PasswordHasher` do ASP.NET Core Identity (PBKDF2), sem o resto do Identity.
- Regra: de 8 a 128 caracteres, sem exigência de maiúscula, número ou símbolo.
- Entrar: `POST /auth/password` com e-mail, senha e, quando a pessoa escolhe o prédio, `condoId`, no mesmo formato da prova do Google e do código (`Proof` em `login.ts`), terminando em `SessionStart`.
- Erro sempre igual para e-mail não cadastrado, pessoa sem senha e senha errada: "E-mail ou senha incorretos." Não pode revelar se o e-mail existe.
- Depois de 5 tentativas erradas seguidas, o e-mail fica bloqueado por 15 minutos (com a mesma mensagem de erro); acertar zera a contagem. Hora pelo `TimeProvider`. *(Decisão do Claude:)* a contagem é por e-mail, numa tabela global, e conta também e-mails não cadastrados, para o bloqueio não revelar quem existe. O bloqueio vale só para a senha: Google, Apple, Facebook e o link de convite continuam funcionando, então quem tenta travar a conta de alguém só trava a senha por 15 minutos. Aceito para o piloto.
- *(Decisão do Claude:)* entrar com senha nunca abre a sessão de administrador. Um e-mail de administrador (`AdminOptions`) que entra com senha só recebe a sessão de um prédio dele; a sessão de administrador continua só pelo Google (e pelo código por e-mail, onde houver).
- Em Minha conta, um cartão "Senha": quem tem senha troca informando a atual; quem não tem (entra pelo Google) cria uma sem informar a atual, pois já provou quem é ao entrar.

## Convite (link de acesso)

- Na tela Pessoas, quem tem `members:manage` vê em cada pessoa a ação "Gerar link de acesso". Gera um link `/<rota de criar senha>?token=…`, mostra-o com "Copiar" e, se a pessoa tem celular, "Enviar pelo WhatsApp" (um link `wa.me` com o número e uma mensagem pronta, aberto pelo próprio membro da equipe; o sistema não envia nada).
- Depois de cadastrar uma pessoa (uma por vez), a tela já oferece o link dela. Na importação por planilha, os links são gerados depois, pessoa a pessoa.
- O link vale 7 dias e uma vez. Gerar outro invalida o anterior. Só o hash do token é guardado, como no `LoginCode`.
- A tela de criar senha (pública, mesma moldura dividida) mostra o e-mail da pessoa, pede a senha duas vezes e, ao salvar, já abre a sessão (com a escolha de prédio, se for o caso). Link vencido, usado ou desconhecido: "Este link não vale mais. Peça um novo à equipe do seu prédio."
- O mesmo link serve para quem já tem senha e a esqueceu: ao usá-lo, a senha é trocada. É o "Esqueci a senha" possível sem e-mail.
- *(Decisão do Claude:)* **Dentro do prédio**, só gera link para alguém quem poderia dar o papel dessa pessoa (`RolePermissions.CanGrant`, regra 6): a equipe gera para morador e conselheiro; só o síndico gera para a equipe e para outro síndico. Ninguém gera link para si mesmo (a própria senha se troca em Minha conta), e e-mail de administrador (`AdminOptions`) nunca recebe link. Sem isso, alguém da equipe poderia criar a senha do síndico e entrar como ele.
- **Proteção entre prédios:** a equipe de um prédio só gera link para uma pessoa cujos vínculos estejam todos em prédios onde quem gera tem `members:manage`. Para uma pessoa que também é de outro prédio, a ação aparece desativada com "Esta pessoa também é de outro condomínio. Ela pode entrar pelo Google ou pedir o link à equipe de lá." Sem isso, o síndico de um prédio poderia criar a senha de alguém e entrar como ela em outro prédio.
  - Regra aplicada (aprovada pelo Felipe): o link só é gerado para quem tem vínculo apenas neste prédio. Saber isso exige ler os vínculos da pessoa em outros prédios, então o filtro do condomínio é desligado nesse ponto. A leitura devolve só a contagem de prédios da pessoa, nunca quais são. Esse arquivo entra na lista do teste `The_condo_filter_is_only_switched_off_at_login_and_for_the_administrator`, e a regra 2 do `AGENTS.md` passa a citá-lo. A lista de Pessoas pode mostrar a ação desativada usando a mesma contagem.
- Gerar link e criar ou trocar senha ficam na auditoria. Nada da senha ou do token vai para o log.

## Apple e Facebook

- Seguem o Google: o site pede o botão ao provedor, recebe uma prova, manda ao servidor, que a confere e cai no `SessionStart`. Nenhuma conta nasce de entrar; só o administrador configurado, como no Google.
- `/auth/options` passa a dizer também se Apple e Facebook estão ligados (e os ids públicos de que o site precisa).
- **Apple:** Sign in with Apple JS. O servidor confere o `id_token` com as chaves públicas da Apple (emissor, público = o Services ID, validade). Se a pessoa escolheu "Ocultar meu e-mail", vem um endereço `privaterelay.appleid.com`, que não bate com o cadastro: a Apple guarda essa escolha para o app, então a mensagem diz para parar de usar Entrar com a Apple neste app nos ajustes do ID Apple e entrar de novo, ou entrar de outra forma.
- **Facebook:** SDK JS do Facebook. O servidor confere o token com a Graph API usando o App ID e o App Secret, e lê o e-mail. Conta sem e-mail é recusada com uma mensagem própria. O e-mail do Facebook vale como prova, como o do Google (decidido pelo Felipe): a Graph API não traz um campo de e-mail confirmado, mas só devolve o e-mail que a pessoa confirmou.
- As chaves vêm de variáveis de ambiente ou do cofre (regra 7), como as do Google. Até alguém criar as contas de desenvolvedor, os botões não aparecem.

## Peças do sistema de design

Peças novas nascem em `web/src/components/design-system/`, com teste e exemplo na `/design`:
- botão de provedor (ícone da marca e texto, com a variante branca de contorno preto da Apple);
- campo de senha (o `Input` com o botão de mostrar e ocultar);
- a moldura dividida (pode ficar em `web/src/layout/`, ao lado do `PublicLayout`);
- o bloco das dicas.

Cores pelo nome da paleta, texto pelas variantes do tema, sem sombra, sem `className` nem `style` nas telas. As cores das marcas (preto e branco da Apple, azul do Facebook, cores do G) ficam dentro da peça do botão, como já acontece com o `whatsapp` no tema.

## Deixado para quem construir

- O nome da rota de criar senha e dos endpoints novos.
- Onde guardar o hash da senha e a contagem de erros (no `User` ou numa entidade ao lado) e a entidade do convite (global, como o `LoginCode`, com a justificativa no `GlobalEntities`).
- O desenho exato da ilustração em SVG, desde que use as cores do tema nos dois esquemas.
- Os textos de erro além dos citados aqui.

## Mudança de 2026-12-18: e-mail pelo Resend no lugar do link da equipe

A revisão das regras achou um furo no link de acesso: quem gera o link vê o token e pode criar a senha no lugar da pessoa; a conferência "só deste prédio" valia na hora de gerar e de usar, mas a senha depois abria prédios e papéis que a pessoa ganhasse mais tarde. Com um provedor de e-mail, quem prova ser dono do e-mail é a própria pessoa, então o link sai das mãos da equipe. Felipe escolheu o Resend (o grátis de 3 mil por mês cobre o piloto).

- **Envio:** um `ResendEmailSender` implementa o `IEmailSender` que já existe, chamando a API do Resend. A chave e o remetente vêm de variáveis de ambiente (`Resend__ApiKey`, `Resend__From`); sem elas, fica o comportamento de hoje (log em desenvolvimento, `MissingEmailSender` fora dele). Com o Resend configurado, o código por e-mail passa a valer também em produção.
- **Criar ou trocar a senha pelo e-mail:** "Esqueci a senha" deixa de ser apagado e passa a se chamar "Criar ou trocar a senha". A pessoa digita o e-mail e recebe um link de uso único no próprio e-mail. A resposta é sempre a mesma, exista o e-mail ou não ("Se este e-mail estiver cadastrado, enviamos um link."). Só e-mails cadastrados em algum prédio recebem; e-mail de administrador nunca recebe. O link vale 1 hora, uma vez; pedir outro invalida o anterior; só o hash do token é guardado. Limite de pedidos por e-mail para não virar canhão de spam (Decisão do Claude: 3 por hora).
- **A tela `/access`** continua: lê o token do link do e-mail, mostra o e-mail, pede a senha duas vezes e abre a sessão, agora com a escolha de prédio quando a pessoa é de mais de um (o link é da pessoa, não de um prédio).
- **Sai:** o "Gerar link de acesso" em Pessoas e depois de cadastrar, o endpoint que a equipe usava, o `inOtherCondos` e a exceção à regra 2 (`MembershipSpread`), que deixa de ser necessária. A tela Pessoas volta a dizer que a pessoa entra com o e-mail cadastrado.
- **Fica igual:** senha em Minha conta, bloqueio de 5 tentativas, Google, Apple e Facebook, e nenhuma senha abre a sessão de administrador.
- **Quem faz fora do código:** criar a conta no Resend, verificar o domínio (SPF e DKIM) e pôr a chave nas variáveis de ambiente do servidor. Isso é do Felipe.
- **Tempo de resposta:** a resposta ainda demora mais para um e-mail que recebe a mensagem do que para um que não recebe, porque o envio acontece dentro do pedido. Aceito para o piloto; uma fila em segundo plano tiraria essa diferença.
