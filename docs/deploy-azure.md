# Subir o painel no Azure

Hospedagem de produção: Azure, região West US 3 (Arizona, Estados Unidos). O plano era Brazil South, mas a assinatura usada tem cota zero de App Service lá e em outras 18 regiões; veja [Região e cota](#região-e-cota). Enquanto isso, os dados dos moradores ficam fora do Brasil.

Estado em 10/12/2026: o painel está no ar no Azure, em `https://sindico.pampadevs.com` (site) e `https://api.sindico.pampadevs.com` (API), com os dados que estavam na Hetzner. Em 22/12/2026 o site passou para `https://gestaointeligente.pampadevs.com` e a API para `https://api.gestaointeligente.pampadevs.com`, cada um com o seu certificado gerenciado do App Service. Enquanto `sindico.pampadevs.com` continuar ligado ao app do site, o nginx manda cada endereço dele para a mesma página no endereço novo (301). O servidor da Hetzner, onde o painel rodou antes, foi desligado no mesmo dia; os volumes com o banco e os arquivos antigos continuam lá. O que falta conferir está no fim, em "Ainda não conferido".

## Como funciona

```
git push main
   └─ GitHub Actions (docker.yml) publica as duas imagens no GHCR
        ghcr.io/felipe-allmeida/sindico/api
        ghcr.io/felipe-allmeida/sindico/web

Azure, grupo de recursos rg-sindico-prod, região West US 3
   plano B1 (uma máquina pequena) com dois apps:
      sindico-web-xxxxxx   o site (nginx + React), no endereço do painel
      sindico-api-xxxxxx   a API, num endereço próprio. Aplica as migrações pendentes ao iniciar
   sindico-sql-xxxxxx      servidor SQL do Azure, com o banco sindico (Azure SQL, plano Basic)
   sindicofilesxxxxxx      arquivos enviados, em Blob Storage
   log-sindico-prod        registros dos dois apps
```

O site e a API têm cada um o seu endereço, por exemplo `painel.seudominio.com.br` e `api.painel.seudominio.com.br`. A página do site chama a API direto no endereço dela, e a API só aceita chamadas vindas do endereço do site (`Cors:Origins`). A Meta também chama a API direto. A variável `API_PUBLIC` do site diz onde a API está. O `xxxxxx` é um sufixo fixo tirado da assinatura; os scripts mostram os nomes.

O banco é SQL Server desde 10/12/2026 (o programa deixou o PostgreSQL nesse dia, porque a assinatura não conseguia criar PostgreSQL pequeno em West US 3). A API entra no banco e no Blob com a identidade do próprio app, sem senha nem chave: o servidor SQL só aceita contas do diretório do Azure, e não existe senha de banco em lugar nenhum.

Os outros segredos ficam nas variáveis de ambiente do app da API, que o Azure guarda cifradas. Não há cofre (Key Vault) por enquanto: quem pode abrir o app no portal consegue ler os valores.

Os arquivos vão para Blob Storage, como [arquitetura.md](arquitetura.md) previa: com `Files:BlobContainer` preenchido a API guarda lá (`BlobFileStore`, em `src/Sindico.Common.Infrastructure/Storage`); sem ele, grava em pasta. Três coisas diferem do previsto:

| Previsto | Como ficou | Por quê |
|---|---|---|
| PostgreSQL | SQL Server (Azure SQL) | A assinatura não cria PostgreSQL B1ms em West US 3 |
| Site em Static Web Apps | Site no mesmo plano da API, com a imagem nginx | Mantém os mesmos cabeçalhos de segurança e a mesma imagem, sem custo a mais |
| E-mail por Communication Services | Não tem | A entrada é pela conta Google |

## Quanto custa por mês

Preço de tabela em dólar, lido em 10/12/2026 na lista pública do Azure para West US 3. Sem impostos.

| Peça | Por mês |
|---|---|
| Plano B1 Linux (site e API) | US$ 12,41 |
| Azure SQL Basic (5 DTU, até 2 GB, cópia de segurança incluída) | US$ 4,90 |
| Arquivos em Blob (cerca de US$ 0,03 por GB), com versões e apagados guardados | Centavos até alguns GB |
| Registros (5 GB gratuitos) e aviso de queda | Centavos |
| **Total** | **Cerca de US$ 17,50** (uns R$ 100 com o dólar a R$ 5,73, PTAX de 10/12/2026, o mesmo de [custos.md](custos.md)) |

O Basic é o banco mais fraco do Azure SQL e para em 2 GB. Quando ficar lento ou perto do limite, o degrau seguinte é o Standard S0 (US$ 14,70, até 250 GB); a troca não perde dado e leva minutos:

```powershell
az sql db update -g rg-sindico-prod -s sindico-sql-xxxxxx -n sindico --edition Standard --service-objective S0
```

O teste de restauração cria um segundo banco Basic por alguns minutos: menos de um centavo de dólar por vez. Meta e Anthropic são cobradas à parte (ver [custos.md](custos.md)).

## O que precisa existir antes

| Item | Onde | Observação |
|---|---|---|
| Assinatura do Azure | Portal do Azure | Com cartão válido. Quem roda os scripts precisa ser dono (Owner) dela, e vira o administrador do servidor SQL |
| Azure CLI | Na sua máquina, com `az login` feito | Os scripts são PowerShell 7 |
| Imagens publicadas | *Actions → docker* do repositório | |
| Token de leitura do GHCR | GitHub → Settings → Developer settings → Personal access tokens | Só o escopo `read:packages`. Crie um novo, só para o Azure |
| Client ID do Google | Google Cloud Console | Valor público |
| Dois endereços | DNS do domínio | Um para o site e um para a API, por exemplo `painel.seudominio.com.br` e `api.painel.seudominio.com.br` |

## Onde entram os segredos

Nenhum segredo vai para o repositório nem para conversas. São de três tipos:

| Segredo | Quem cria | Onde fica |
|---|---|---|
| Chave das sessões | O script, sozinho, ao acaso | Nas variáveis de ambiente do app da API. Ninguém precisa ver |
| Token do GHCR | Você, no GitHub | Você digita em `set-registry.ps1`; fica guardado nos dois apps |
| Token e chave do app da Meta, token de verificação, chave da Anthropic | Você, na Meta e na Anthropic | Você digita em `set-secret.ps1`; ficam nas variáveis de ambiente do app da API |

O banco não tem senha: a API entra com a identidade do app, e você, com o seu login do Azure.

O que você digita não aparece na tela nem fica no histórico do terminal. No Azure, os valores ficam cifrados, mas aparecem para quem abre *Variáveis de ambiente* do app no portal: dê acesso ao grupo de recursos só a quem pode vê-los.

## Primeira vez

Os comandos rodam na pasta `deploy/azure`. Troque `MINHA-ASSINATURA` pelo nome ou pelo identificador da assinatura (`az account list -o table` mostra). Se for rodar de outra pasta, use o caminho completo do script.

### 1. Criar os recursos

```powershell
./provision.ps1 -Subscription "MINHA-ASSINATURA" -AdminEmail "conta-google-do-administrador" -GoogleClientId "xxxx.apps.googleusercontent.com" -AlertEmail "quem-recebe-aviso-de-queda"
```

O script mostra a lista e o custo e só continua se você digitar `sim`. Leva uns 10 minutos. Pode rodar de novo quando quiser: o que existe fica como está.

Para criar o usuário da API dentro do banco, o script abre o servidor SQL para o endereço da sua máquina por alguns segundos (regra `script-temporary`) e fecha em seguida.

No fim ele mostra os endereços provisórios do site (`https://sindico-web-xxxxxx.azurewebsites.net`) e da API (`https://sindico-api-xxxxxx.azurewebsites.net`). Ainda não respondem: falta a credencial das imagens. Com os provisórios o painel já funciona inteiro, o que serve para conferir tudo antes de mexer no DNS.

### 2. Credencial das imagens

```powershell
./set-registry.ps1 -Subscription "MINHA-ASSINATURA" -GitHubUser "felipe-allmeida"
```

Cole o token do GHCR quando pedir. Em alguns minutos, `https://sindico-web-xxxxxx.azurewebsites.net/healthz` responde `ok` (o site) e `https://sindico-api-xxxxxx.azurewebsites.net/up` responde `{"status":"ok"}` (a API, já com as tabelas criadas).

### 3. Endereços e HTTPS

```powershell
./domain.ps1 -Subscription "MINHA-ASSINATURA" -SiteDomain painel.seudominio.com.br -ApiDomain api.painel.seudominio.com.br
```

Ele mostra quatro registros para criar no DNS: para cada endereço, um `CNAME` que aponta para o app e um `TXT` que prova que o domínio é seu. Os `TXT` podem ser criados a qualquer hora e não mudam nada. **Os `CNAME` são a troca:** se o nome hoje aponta para outro servidor, ele deixa de apontar para lá nesse momento (um registro `A` antigo no mesmo nome precisa ser apagado antes). Não é preciso comprar domínio nem certificado no Azure. Crie os quatro, espere responderem (`nslookup painel.seudominio.com.br`) e rode de novo com `-Bind`:

```powershell
./domain.ps1 -Subscription "MINHA-ASSINATURA" -SiteDomain painel.seudominio.com.br -ApiDomain api.painel.seudominio.com.br -Bind
```

Com `-Bind` os dois endereços ganham certificado (gratuito, o Azure renova sozinho), a API passa a aceitar chamadas vindas do endereço do site e o site passa a chamar a API no endereço dela. Os endereços provisórios continuam funcionando. Leva uns 5 minutos, quase tudo esperando os certificados.

Duas coisas esperadas logo depois da troca:

- Por um ou dois minutos, enquanto a API reinicia, a tela de entrada pode mostrar o formulário de código por e-mail no lugar do botão do Google. Recarregue a página.
- Quem abriu o endereço antigo há pouco pode continuar indo para o servidor antigo por alguns minutos, até o DNS do provedor de internet esquecer o endereço velho.

### 4. Google

No Google Cloud Console, em *APIs e serviços → Credenciais*, abra o Client ID e confira que `https://painel.seudominio.com.br` está em **Origens JavaScript autorizadas**. Para entrar pelo endereço provisório durante a conferência, acrescente também `https://sindico-web-xxxxxx.azurewebsites.net`.

### 5. Primeiro acesso

1. Abra o endereço do site, em `/app`, e entre com a conta de `-AdminEmail`. Ela cai na tela dos prédios.
2. Crie o prédio e informe o nome e o e-mail do síndico. Enquanto o Resend não estiver ligado, esse e-mail precisa ser uma conta Google, porque a hospedagem não envia o código nem o link da senha.
3. O síndico entra com o Google e cadastra as pessoas do prédio.

Quem não está cadastrado em nenhum prédio não entra, mesmo com conta Google válida.

### 6. Publicação pelo GitHub

```powershell
./github-oidc.ps1 -Subscription "MINHA-ASSINATURA" -SiteDomain painel.seudominio.com.br -ApiDomain api.painel.seudominio.com.br
```

Cria uma identidade que só o ramo `main` do repositório consegue usar, com poder só sobre o grupo de recursos do painel, e grava os nomes como variáveis do repositório. Não há senha guardada no GitHub. Precisa do `gh` logado.

A partir daí o fluxo **deploy-azure** publica sozinho a cada push na `main` (ver "Atualizar").

### 7. Testar a restauração

```powershell
./restore-test.ps1 -Subscription "MINHA-ASSINATURA"
```

Restaura o banco de 10 minutos atrás num banco provisório no mesmo servidor, conta as linhas das tabelas principais nos dois, mostra lado a lado e apaga o provisório. Depois grava um arquivo de teste no Blob, apaga, traz de volta e confere contra o original. Leva uns 10 minutos. Um banco criado há menos de uns 15 minutos ainda não tem ponto de restauração. Faça com dados de verdade já no banco, e repita de tempos em tempos.

## Ligar o WhatsApp de produção

O que a conversa faz está em [arquitetura.md](arquitetura.md). Aqui fica o caminho para sair do número de teste.

### O que funciona sem modelo aprovado

A Meta só deixa mandar texto livre para quem escreveu nas últimas 24 horas.

- **Funciona sem modelo:** tudo o que é resposta: a conversa com a assistente, abrir chamado, reserva, documento, e o retorno de chamado ou de reserva para quem escreveu no último dia. Um aviso publicado chega na hora para quem escreveu no último dia.
- **Não funciona sem modelo:** mensagem que o painel inicia. Hoje é uma só: o toque de "há um aviso novo" para quem não escreveu no último dia. Sem o modelo essa pessoa não recebe nada na hora, e o aviso chega quando ela escrever de novo.

### Na Meta, nesta ordem

Os nomes das telas são os de dezembro de 2026; a Meta muda isso com frequência.

1. **Verificação da empresa.** `business.facebook.com` → *Configurações → Central de segurança → Iniciar verificação*, no portfólio empresarial do app. Pede CNPJ, endereço e um documento. Pode levar dias: é o primeiro item. Dá para conversar com número de verdade antes de ela sair, com limites menores e sem a análise do nome de exibição.
2. **Modelo de mensagem.** *Gerenciador do WhatsApp → Modelos de mensagem → Criar modelo*. O painel usa um só:

   | Campo | Valor |
   |---|---|
   | Nome | `novo_aviso` |
   | Categoria | Utilidade |
   | Idioma | Português (BR) |
   | Corpo | `Há um aviso novo do {{1}}: {{2}}. Responda esta mensagem para receber o aviso completo.` |
   | Exemplo de `{{1}}` | O nome de um prédio |
   | Exemplo de `{{2}}` | O título de um aviso, como `Manutenção do elevador na quinta-feira` |
   | Botão (opcional) | Resposta rápida `Ver aviso` |

   O mesmo modelo avisa de uma enquete aberta, com `Enquete: ` e a pergunta no lugar do título.

   Sem cabeçalho nem rodapé. A análise costuma levar de minutos a um dia. Se a Meta mudar a categoria para Marketing, conteste: o preço é outro. O modelo pertence à conta do WhatsApp, não ao número.
3. **Número de produção.** *Gerenciador do WhatsApp → Números de telefone → Adicionar número*. O número não pode ter WhatsApp instalado em celular nenhum, nem o comum nem o Business, e precisa receber SMS ou ligação para o código. Escolha o **nome de exibição** nessa tela: ele tem de ter relação com o nome da empresa.
4. **Registrar o número.** Número novo só envia depois de registrado, e isso só se faz por chamada à API, com um PIN de 6 dígitos que você inventa e guarda (é a verificação em duas etapas do número). No seu terminal:

   ```powershell
   $token = Read-Host "Token do usuário do sistema" -MaskInput; $pin = Read-Host "PIN de 6 dígitos" -MaskInput; Invoke-RestMethod -Method Post -Uri "https://graph.facebook.com/v21.0/ID-DO-NUMERO/register" -Headers @{ Authorization = "Bearer $token" } -ContentType "application/json" -Body (@{ messaging_product = "whatsapp"; pin = $pin } | ConvertTo-Json); $token = $pin = $null
   ```

   `ID-DO-NUMERO` é a "Identificação do número de telefone" em *WhatsApp → Configuração da API*. A resposta esperada é `success: True`.
5. **Forma de pagamento.** Na conta do WhatsApp, cadastre um cartão. Sem ele o modelo não é enviado.
6. **Token permanente.** *Configurações do negócio → Usuários → Usuários do sistema*: crie um usuário do sistema administrador, dê a ele o app e a conta do WhatsApp com controle total e gere um token sem validade com `whatsapp_business_messaging` e `whatsapp_business_management`. O token da tela "Configuração da API" vence em 24 horas.
7. **App publicado.** *Configurações do app → Básico*: informe a URL da política de privacidade e mude o app para publicado.

### No Azure

Um comando por vez; cada um reinicia a API (uns 30 segundos).

```powershell
./set-secret.ps1 -Subscription "MINHA-ASSINATURA" -Name MetaAppSecret
./set-secret.ps1 -Subscription "MINHA-ASSINATURA" -Name MetaVerifyToken
./set-secret.ps1 -Subscription "MINHA-ASSINATURA" -Name MetaAccessToken
./set-secret.ps1 -Subscription "MINHA-ASSINATURA" -Name AnthropicApiKey
./set-secret.ps1 -Subscription "MINHA-ASSINATURA" -Name MetaPhoneNumberId -Value ID-DO-NUMERO
./set-secret.ps1 -Subscription "MINHA-ASSINATURA" -Name MetaNoticeTemplate -Value novo_aviso
```

Os quatro primeiros pedem o valor sem mostrar. A chave secreta do app está em *Configurações do app → Básico*; o token de verificação é um texto que você inventa. `MetaNoticeTemplate` só depois de o modelo estar aprovado.

### Apontar o recebimento para o Azure

O app da Meta tem um endereço de recebimento só: apontar para cá tira de onde estava, na hora.

Em `developers.facebook.com/apps` → o app → *WhatsApp → Configuration → Webhook → Edit* (ou *Casos de uso → Personalizar → Configuração*):

- **URL de callback:** `https://api.painel.seudominio.com.br/webhooks/meta` (direto na API, sem `/api`)
- **Verificar token:** o mesmo texto digitado em `MetaVerifyToken`
- *Verificar e salvar*, e assine o campo **`messages`**.

### Testar

Cadastre um celular em *Pessoas* e mande "Oi" para o número de produção. A resposta abre com "Assistente virtual · nome do prédio". Depois publique um aviso com outro celular cadastrado que não escreveu no último dia: ele recebe o modelo, e o aviso inteiro ao responder.

## Os dados que vieram da Hetzner

Feito uma vez, em 10/12/2026, e não precisa ser repetido. Fica aqui o registro do que foi feito:

1. A pasta de dados do PostgreSQL e a pasta de arquivos foram copiadas do servidor da Hetzner por SSH, só lendo.
2. A cópia subiu num PostgreSQL local, e um programa feito para a ocasião copiou tabela por tabela para o SQL Server, numa transação só, preservando os identificadores e a numeração dos chamados. No fim ele comparou a contagem de linhas de cada tabela nos dois lados e mandou o SQL Server conferir todas as ligações entre as tabelas.
3. Os arquivos foram enviados para o Blob com os mesmos nomes (`az storage blob upload-batch --auth-mode login`).

Vieram 21 tabelas com conteúdo (1 prédio, 3 pessoas, 6 chamados, 44 mensagens de conversa, entre outras) e 2 arquivos, com contagens e tamanhos iguais nos dois lados. O programa de cópia não ficou no repositório: o PostgreSQL deixou de existir no projeto.

## Atualizar

**Todo push na `main` vai para produção.** O fluxo `docker` constrói as imagens do commit e, quando termina bem, o fluxo `deploy-azure` roda sozinho e põe no ar o commit mais novo da `main` (`sha-xxxxxxx`). Se dois pushes saem quase juntos e as imagens terminam fora de ordem, o mais antigo não passa por cima do mais novo. Leva uns 10 minutos do push até o ar. Os testes (`api-ci`, `web-ci`) rodam ao lado e não seguram a publicação: um push com teste quebrado também vai para o ar.

O fluxo troca a API primeiro, espera ela responder já na versão nova (as migrações rodam aí), troca o site e confere do mesmo jeito. A versão no ar aparece em `/up` na API e em `/version.txt` no site. Se a API não responder em 10 minutos, o fluxo falha e o painel fica fora até o conserto. Para voltar a uma versão: *Actions → deploy-azure → Run workflow*, com a etiqueta antiga. Voltar a imagem não desfaz migração: se a versão nova mudou tabelas, restaure o banco junto.

Sem o GitHub, da sua máquina: `az webapp restart -g rg-sindico-prod -n sindico-api-xxxxxx` e o mesmo para o `web` baixam a `latest` de novo.

### E-mail e outras entradas

Cada linha guarda uma chave no app da API, que reinicia sozinho. As duas que são segredo o script pede na tela; nenhuma vai para o repositório. Troque o domínio pelo seu e deixe a barra no fim do endereço do painel.

```powershell
./set-secret.ps1 -Subscription "MINHA-ASSINATURA" -Name ResendApiKey
./set-secret.ps1 -Subscription "MINHA-ASSINATURA" -Name ResendFrom -Value "Pampa Devs - Gestão Inteligente <no-reply@dominio>"
./set-secret.ps1 -Subscription "MINHA-ASSINATURA" -Name SiteBaseUrl -Value "https://dominio/app/"
./set-secret.ps1 -Subscription "MINHA-ASSINATURA" -Name AppleClientId -Value "o-services-id"
./set-secret.ps1 -Subscription "MINHA-ASSINATURA" -Name FacebookAppId -Value "o-id-do-app"
./set-secret.ps1 -Subscription "MINHA-ASSINATURA" -Name FacebookAppSecret
```

O Resend só envia depois de o domínio do remetente ser verificado lá (SPF e DKIM no DNS). As três primeiras ligam o código por e-mail e "Criar ou trocar a senha"; as da Apple e do Facebook mostram os botões. O que cada uma faz está em "Login e papéis" em [arquitetura.md](arquitetura.md). O site só carrega scripts dos endereços listados em `web/security-headers.inc.template`; outra forma de entrar pede o endereço dela ali.

### Uma vez: e-mails guardados antes da dobra

A versão que dobra os e-mails (formas de compatibilidade do Unicode, como letras de largura cheia: `ａdmin@x.test` vira `admin@x.test`) só dobra o que entra dali em diante. Antes do primeiro push na `main` com essa mudança, liste no *Query editor* do banco, no portal do Azure, as pessoas cujo e-mail guardado pode precisar da dobra:

```sql
SELECT id, email
FROM users
WHERE email COLLATE Latin1_General_BIN2 LIKE N'%[^ -~]%'
   OR email COLLATE Latin1_General_BIN2 <> LOWER(email) COLLATE Latin1_General_BIN2;
```

A lista pega a mais (todo e-mail com algo fora do ASCII visível, acentos inclusive, ou com letra maiúscula). Para cada linha, compare com o que `EmailAddress.Normalize` dá (`src/Modules/Sindico.Identity/Domain/Entities.cs`): se for igual, a linha está certa. Se for diferente, troque o e-mail pela forma dobrada só depois de confirmar com a pessoa que a caixa é dela. Um administrador cuja linha está guardada sem a dobra perde a sessão de administrador até a linha ser corrigida.

## Cópia de segurança

| O quê | Como | Guarda |
|---|---|---|
| Banco | O próprio Azure, sem nada a fazer: cópia contínua, restaura em qualquer minuto | 7 dias (o máximo do plano Basic; no Standard vai a 35) |
| Arquivos | O próprio Blob, sem nada a fazer: guarda toda versão de cada arquivo e segura o que for apagado | 30 dias para o apagado |
| Depósito de arquivos apagado inteiro | A conta de armazenamento segura o depósito apagado | 30 dias |

As cópias ficam na mesma região (West US 3). Não há cópia em outra região.

**Restaurar o banco de verdade.** Restaura-se sempre para um banco novo no mesmo servidor, nunca por cima:

```powershell
az sql db restore -g rg-sindico-prod -s sindico-sql-xxxxxx -n sindico --dest-name sindico-restaurado --time "2026-12-15T14:30:00Z" --edition Basic --service-objective Basic
```

A hora é em UTC (Brasília mais 3). O usuário da API vem junto na cópia. Depois, no portal, app da API → *Variáveis de ambiente*, troque `Database=sindico` por `Database=sindico-restaurado` em `ConnectionStrings__Database` e salve (a API reinicia sozinha). O banco antigo continua cobrando até ser apagado.

**Restaurar um arquivo.** No portal: conta de armazenamento → *Contêineres* → `files` → ligue *Mostrar blobs excluídos* → o arquivo → *Restaurar*. Para voltar a uma versão antiga, abra o arquivo → *Versões*.

## O que esta hospedagem ainda não faz

- **Não envia e-mail até o Resend ser ligado** (ver "E-mail e outras entradas"). Sem ele a API usa `MissingEmailSender`, que recusa todo envio: não há código nem link da senha, a entrada é pelas contas ligadas (Google, Apple, Facebook) e o e-mail do chamado urgente não sai: a falha fica no registro da API e o chamado continua aberto como urgente.
- **A API é pública.** Ela precisa ser: o navegador e a Meta a chamam direto. Toda rota de dados exige sessão, e o recebimento da Meta confere a assinatura de cada mensagem. Dá para escondê-la atrás do site (um endereço só, com o nginx repassando `/api`) sem mudar o código.
- **O servidor SQL aceita conexão de dentro do Azure inteiro**, não só do nosso app; o que protege é que ele só deixa entrar contas do nosso diretório (não há senha para adivinhar) e a conexão cifrada. Fechar numa rede privada é o próximo passo de segurança.
- **Não tem cofre de segredos (Key Vault).** Os segredos ficam nas variáveis de ambiente do app da API. É mais simples; o custo é que quem abre o app no portal os lê, e não há registro de quem leu.
- **Uma máquina só.** Se ela reinicia, o painel fica fora por um ou dois minutos. O que estava na fila de tarefas (um aviso publicado, um retorno de chamado) espera na tabela e sai quando a API volta; ver "Tarefas em segundo plano" em [arquitetura.md](arquitetura.md).
- **Não tem cache nem CDN.** O cache das respostas mais pedidas está planejado para uma etapa seguinte, no próprio banco, num schema separado. CDN não entra: os arquivos são privados, e a API confere a sessão antes de entregar cada um.

## Problemas comuns

| O que aparece | Causa provável | O que fazer |
|---|---|---|
| `provision.ps1` para em `AuthorizationFailed` | A sua conta não é dona da assinatura | Peça o papel Owner, ou rode com a conta que criou a assinatura |
| O plano não é criado: `Current Limit (B1 App Service instances): 0` | Cota zero de App Service na região, mesmo com a tela de cotas mostrando 30 | Veja [Região e cota](#região-e-cota) |
| O banco não é criado: região ou tamanho indisponível para a assinatura | Assinatura com restrição na região | Veja [Região e cota](#região-e-cota) |
| Site responde "Application Error" ou `:( ` logo depois do passo 2 | A imagem ainda está sendo baixada | Espere 5 minutos |
| Continua sem responder; o registro diz `unauthorized` ou `denied` ao baixar a imagem | Token do GHCR errado, vencido ou sem `read:packages` | Rode `set-registry.ps1` de novo |
| O site abre e a API (`/up` no endereço dela) dá 502 ou 504 | A API não subiu | Veja o registro: `az webapp log tail -g rg-sindico-prod -n sindico-api-xxxxxx` |
| O registro da API diz `Jwt:Key is missing` ou que falta a cadeia de conexão | Uma variável do app foi apagada | Rode `provision.ps1` de novo: ele recria o que falta (uma chave de sessão nova derruba as sessões abertas) |
| O registro da API diz `Login failed for user '<token-identified principal>'` | O usuário da API não existe no banco (banco recriado, ou app recriado com outra identidade) | Rode `provision.ps1` de novo: ele recria o usuário |
| O registro da API diz que não conseguiu conectar ao banco | A regra `AllowAzureServices` do servidor SQL foi apagada | Rode `provision.ps1` de novo |
| O site abre, mas toda tela diz "Sem conexão com o servidor"; o console do navegador fala em CORS | O endereço do site não está em `Cors__Origins` do app da API, ou `API_PUBLIC` do app do site aponta para outro lugar | Rode `domain.ps1 -Bind` de novo; ele regrava os dois |
| A tela de entrada pede código por e-mail no lugar do botão do Google | A página não conseguiu falar com a API (reiniciando, ou CORS) | Recarregue depois de um minuto; se continuar, veja a linha de cima |
| Enviar ou baixar arquivo dá erro, e o registro da API diz `AuthorizationPermissionMismatch` ou 403 do armazenamento | A API ainda não tem permissão no depósito, ou a permissão nova demorou a valer | Espere 5 minutos; se continuar, rode `provision.ps1` de novo |
| `restore-test.ps1` ou a carga de arquivos falha com 403 | A sua conta ainda não tem permissão nos arquivos | Rode `provision.ps1` de novo e espere alguns minutos |
| `set-secret.ps1 is not recognized` | O terminal está em outra pasta | Entre em `deploy/azure` ou use o caminho completo do script |
| `domain.ps1 -Bind` recusa o endereço | O `TXT asuid.` ou o `CNAME` ainda não propagou | Confira com `nslookup -type=TXT asuid.painel.seudominio.com.br` e tente de novo |
| O certificado não sai | O `CNAME` passa por um intermediário (nuvem laranja da Cloudflare ligada) | Deixe o registro como "somente DNS" |
| Botão do Google não aparece, ou `origin_mismatch` | Endereço do site fora das origens autorizadas (vale também para o endereço provisório) | Passo 4 |
| A Meta recusa o endereço de recebimento ao salvar | Falta `MetaAppSecret` ou `MetaVerifyToken`, ou o token digitado na Meta é outro | Rode `set-secret.ps1` de novo para os dois |
| Mensagem chega e ninguém responde | Token de acesso vencido ou sem acesso ao número novo; o registro diz "Meta refused a WhatsApp message" com o código | Gere o token do usuário do sistema e rode `set-secret.ps1 -Name MetaAccessToken` |
| Erro 133010 no registro | O número não foi registrado | "Na Meta", item 4 |
| Aviso publicado e a tela mostra "falharam" | Modelo com outro nome, não aprovado, ou conta sem forma de pagamento | Confira `MetaNoticeTemplate` e o estado do modelo |
| O fluxo `deploy-azure` falha no login | As variáveis do repositório não existem, ou o fluxo rodou fora da `main` | Passo 6; rode a partir da `main` |
| A tela diz que a entrada está indisponível | `Google__ClientId` vazio no app da API | Rode `provision.ps1` com `-GoogleClientId` |
| "O Google não confirmou esta entrada" | O Client ID do app da API não é o mesmo do botão, ou o relógio do servidor está errado | Confira `Google__ClientId` |
| "Este e-mail não está ligado a nenhum condomínio" | A conta Google não está cadastrada em nenhum prédio | O síndico cadastra a pessoa com esse e-mail |
| "Este número não está cadastrado em nenhum prédio" | O celular não está no cadastro da pessoa | Cadastre em *Pessoas* |
| Texto livre cai sempre no menu | Chave da Anthropic vazia ou inválida, ou conta sem crédito; o registro da API diz "The interpreter could not read a message" | Confira o saldo no console da Anthropic e rode `set-secret.ps1 -Name AnthropicApiKey` |

## Região e cota

A região fica em `Location`, em `deploy/azure/common.ps1`. Hoje é `westus3`.

Em 10/12/2026 a assinatura usada (pré-paga, sem histórico de uso) tinha duas travas, e nenhuma aparecia antes de tentar criar de verdade:

- **App Service.** Recusava criar plano em 19 regiões, entre elas Brazil South, East US, East US 2 e Central US, com o erro `Current Limit (B1 App Service instances): 0`. A tela *Quotas* do portal mostrava limite 30 nessas regiões e não deixava pedir aumento; dois pedidos pela API de cotas terminaram em falha. Outras 30 regiões aceitavam o B1, entre elas West US 2, West US 3, Chile Central e Mexico Central.
- **PostgreSQL.** Em West US 3, recusava o Flexible Server B1ms (`SkuNotAvailable`) nas zonas testadas, embora a consulta de disponibilidade e a validação dissessem que aceitava. O Azure SQL foi criado lá sem problema, e por isso o programa passou para SQL Server.

A validação de um modelo (`az deployment group validate`) acerta para o App Service, mas errou para o PostgreSQL: só criar o recurso responde de verdade.

Para voltar a Brazil South: abra um chamado no portal, em *Help + support → Service and subscription limits (quotas) → Function or Web App*, com o erro acima (a API de suporte não aceita chamado de assinatura com plano de suporte gratuito). Quando o plano B1 puder ser criado lá, troque `Location`, crie de novo e leve o banco (`az sql db copy`) e os arquivos (`az storage blob copy`). O nome do grupo e dos recursos não muda, então o grupo antigo precisa ser apagado antes.

## Ainda não conferido

A hospedagem subiu em 10/12/2026 com os scripts, a entrada pelo Google, os dados da Hetzner e o recebimento da Meta conferidos. Falta conferir:

- A resposta da assistente pelo WhatsApp a partir do Azure, de ponta a ponta.
- Um envio de arquivo pelo painel gravando no Blob (os arquivos que estão lá foram enviados pela linha de comando).
- `restore-test.ps1`: foi reescrito para o Azure SQL e não foi rodado.
- O aviso de queda por e-mail (`-AlertEmail` não foi passado).
