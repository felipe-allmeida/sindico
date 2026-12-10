# Subir o painel no Azure

Hospedagem de produção: Azure, região Brazil South, para os dados dos moradores ficarem no Brasil. O servidor da Hetzner ([deploy-hetzner.md](deploy-hetzner.md)) fica como reserva até esta estar conferida.

Estado em 10/12/2026: os scripts e este guia estão escritos; nada foi criado no Azure ainda. O que já foi conferido e o que falta está no fim, em "O que foi conferido".

## Como funciona

```
git push main
   └─ GitHub Actions (docker.yml) publica as mesmas duas imagens da Hetzner no GHCR
        ghcr.io/felipe-allmeida/sindico/api
        ghcr.io/felipe-allmeida/sindico/web

Azure, grupo de recursos rg-sindico-prod, região Brazil South
   plano B1 (uma máquina pequena) com dois apps:
      sindico-web-xxxxxx   o site (nginx + React), no endereço do painel
      sindico-api-xxxxxx   a API, num endereço próprio. Aplica as migrações pendentes ao iniciar
   sindico-pg-xxxxxx       PostgreSQL 17 (Flexible Server B1ms, 32 GB)
   sindicofilesxxxxxx      arquivos enviados, em Blob Storage; a API entra com a identidade dela, sem chave
   log-sindico-prod        registros dos dois apps
```

O site e a API têm cada um o seu endereço, por exemplo `painel.seudominio.com.br` e `api.painel.seudominio.com.br`. A página do site chama a API direto no endereço dela, e a API só aceita chamadas vindas do endereço do site (`Cors:Origins`). A Meta também chama a API direto. Na Hetzner continua tudo num endereço só; a mesma imagem serve aos dois jeitos (a variável `API_PUBLIC` do site diz onde a API está). O `xxxxxx` é um sufixo fixo tirado da assinatura; os scripts mostram os nomes.

Os segredos ficam nas variáveis de ambiente do app da API, que o Azure guarda cifradas. Não há cofre (Key Vault) por enquanto: quem pode abrir o app no portal consegue ler os valores.

Os arquivos vão para Blob Storage, como [arquitetura.md](arquitetura.md) previa: com `Files:BlobContainer` preenchido a API guarda lá (`BlobFileStore`, em `src/Sindico.Api/Startup`); sem ele, continua gravando em pasta, como na Hetzner. Duas coisas diferem do previsto, para caber no prazo:

| Previsto | Como ficou | Por quê |
|---|---|---|
| Site em Static Web Apps | Site no mesmo plano da API, com a mesma imagem nginx da Hetzner | Mantém os mesmos cabeçalhos de segurança e a mesma imagem, sem custo a mais |
| E-mail por Communication Services | Não tem | A entrada continua sendo pela conta Google, como na Hetzner |

## Quanto custa por mês

Preço de tabela em dólar, lido em 10/12/2026 na lista pública do Azure para Brazil South. Sem impostos.

| Peça | Por mês |
|---|---|
| Plano B1 Linux (site e API) | US$ 14,60 |
| PostgreSQL B1ms com 32 GB | US$ 32,54 |
| Arquivos em Blob (cerca de US$ 0,03 por GB), com versões e apagados guardados | Centavos até alguns GB |
| Registros (5 GB gratuitos) e aviso de queda | Centavos |
| **Total** | **Cerca de US$ 48** (uns R$ 275 com o dólar a R$ 5,70, PTAX de 04/12/2026) |

O teste de restauração cria um segundo banco por menos de uma hora: cerca de 5 centavos de dólar por vez. Meta e Anthropic são cobradas à parte, como hoje (ver [custos.md](custos.md)).

## O que precisa existir antes

| Item | Onde | Observação |
|---|---|---|
| Assinatura do Azure | Portal do Azure | Com cartão válido. Quem roda os scripts precisa ser dono (Owner) dela |
| Azure CLI | Na sua máquina, com `az login` feito | Os scripts são PowerShell 7 |
| Imagens publicadas | *Actions → docker* do repositório | As mesmas da Hetzner |
| Token de leitura do GHCR | GitHub → Settings → Developer settings → Personal access tokens | Só o escopo `read:packages`. Crie um novo, só para o Azure |
| Client ID do Google | Google Cloud Console | O mesmo da Hetzner; valor público |
| Dois endereços | DNS do domínio | Um para o site e um para a API, por exemplo `painel.seudominio.com.br` e `api.painel.seudominio.com.br` |
| Docker ligado | Na sua máquina | Só para o teste de restauração e para trazer os dados da Hetzner |

## Onde entram os segredos

Nenhum segredo vai para o repositório nem para conversas. São de três tipos:

| Segredo | Quem cria | Onde fica |
|---|---|---|
| Senha do banco e chave das sessões | O script, sozinho, ao acaso | Nas variáveis de ambiente do app da API. Ninguém precisa ver |
| Token do GHCR | Você, no GitHub | Você digita em `set-registry.ps1`; fica guardado nos dois apps |
| Token e chave do app da Meta, token de verificação, chave da Anthropic | Você, na Meta e na Anthropic | Você digita em `set-secret.ps1`; ficam nas variáveis de ambiente do app da API |

O que você digita não aparece na tela nem fica no histórico do terminal. No Azure, os valores ficam cifrados, mas aparecem para quem abre *Variáveis de ambiente* do app no portal: dê acesso ao grupo de recursos só a quem pode vê-los.

## Primeira vez

Todos os comandos rodam na pasta `deploy/azure`. Troque `MINHA-ASSINATURA` pelo nome da assinatura (`az account list -o table` mostra).

### 1. Criar os recursos

```powershell
./provision.ps1 -Subscription "MINHA-ASSINATURA" -AdminEmail "conta-google-do-administrador" -GoogleClientId "xxxx.apps.googleusercontent.com" -AlertEmail "quem-recebe-aviso-de-queda"
```

O script mostra a lista e o custo e só continua se você digitar `sim`. Leva de 10 a 15 minutos, quase tudo no banco. Pode rodar de novo quando quiser: o que existe fica como está.

No fim ele mostra os endereços provisórios do site (`https://sindico-web-xxxxxx.azurewebsites.net`) e da API (`https://sindico-api-xxxxxx.azurewebsites.net`). Ainda não respondem: falta a credencial das imagens. Com os provisórios o painel já funciona inteiro, o que serve para conferir tudo antes de mexer no DNS.

### 2. Credencial das imagens

```powershell
./set-registry.ps1 -Subscription "MINHA-ASSINATURA" -GitHubUser "felipe-allmeida"
```

Cole o token do GHCR quando pedir. Em alguns minutos, `https://sindico-web-xxxxxx.azurewebsites.net/healthz` responde `ok` (o site) e `https://sindico-api-xxxxxx.azurewebsites.net/up` responde `{"status":"ok"}` (a API, já com o banco migrado).

### 3. Endereços e HTTPS

```powershell
./domain.ps1 -Subscription "MINHA-ASSINATURA" -SiteDomain painel.seudominio.com.br -ApiDomain api.painel.seudominio.com.br
```

Ele mostra quatro registros para criar no DNS: para cada endereço, um `CNAME` que aponta para o app e um `TXT` que prova que o domínio é seu. Os `TXT` podem ser criados a qualquer hora e não mudam nada. **Os `CNAME` são a troca:** se o nome hoje aponta para outro servidor (a Hetzner), ele deixa de apontar para lá nesse momento. Crie os quatro, espere responderem (`nslookup painel.seudominio.com.br`) e rode de novo com `-Bind`:

```powershell
./domain.ps1 -Subscription "MINHA-ASSINATURA" -SiteDomain painel.seudominio.com.br -ApiDomain api.painel.seudominio.com.br -Bind
```

Com `-Bind` os dois endereços ganham certificado (gratuito, o Azure renova sozinho), a API passa a aceitar chamadas vindas do endereço do site e o site passa a chamar a API no endereço dela. Os endereços provisórios continuam funcionando. Entre a troca do `CNAME` e o fim do `-Bind` (alguns minutos) o nome responde com aviso de certificado.

### 4. Google

No Google Cloud Console, em *APIs e serviços → Credenciais*, abra o Client ID e confira que `https://painel.seudominio.com.br` está em **Origens JavaScript autorizadas**. Para entrar pelo endereço provisório durante a conferência, acrescente também `https://sindico-web-xxxxxx.azurewebsites.net`. Se o endereço do site é o mesmo que já era usado na Hetzner, ele já está lá.

### 5. Primeiro acesso

Abra o endereço e entre com a conta de `-AdminEmail`. Ela cai na tela dos prédios. Se você trouxe os dados da Hetzner (seção abaixo), os prédios já estão lá; se não, crie o prédio e o síndico como em [deploy-hetzner.md](deploy-hetzner.md), passo 7.

### 6. Publicação pelo GitHub

```powershell
./github-oidc.ps1 -Subscription "MINHA-ASSINATURA" -SiteDomain painel.seudominio.com.br -ApiDomain api.painel.seudominio.com.br
```

Cria uma identidade que só o ramo `main` do repositório consegue usar, com poder só sobre o grupo de recursos do painel, e grava os nomes como variáveis do repositório. Não há senha guardada no GitHub. Precisa do `gh` logado.

A partir daí existe o fluxo **deploy-azure** em *Actions*, que você dispara à mão para publicar uma versão (ver "Atualizar"). Ele só funciona depois que o arquivo dele estiver na `main`.

### 7. Testar a restauração

```powershell
./restore-test.ps1 -Subscription "MINHA-ASSINATURA"
```

Restaura o banco de 10 minutos atrás num servidor provisório, conta as linhas das tabelas principais nos dois, mostra lado a lado e apaga o provisório. Depois grava um arquivo de teste no Blob, apaga, traz de volta e confere contra o original. Leva uns 20 minutos e precisa do Docker ligado. Faça com dados de verdade já no banco, e repita de tempos em tempos.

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

**Este passo tira a conversa da Hetzner na hora:** o app da Meta tem um endereço de recebimento só. Faça depois de o painel no Azure estar conferido.

Em *Casos de uso → Personalizar → Configuração*:

- **URL de callback:** `https://api.painel.seudominio.com.br/webhooks/meta` (direto na API, sem `/api`)
- **Verificar token:** o mesmo texto digitado em `MetaVerifyToken`
- *Verificar e salvar*, e assine o campo **`messages`**.

Para voltar à Hetzner, ponha de novo a URL de lá (`https://sindico.pampadevs.com/api/webhooks/meta`) com o token de verificação de lá.

### Testar

Cadastre um celular em *Pessoas* e mande "Oi" para o número de produção. A resposta abre com "Assistente virtual · nome do prédio". Depois publique um aviso com outro celular cadastrado que não escreveu no último dia: ele recebe o modelo, e o aviso inteiro ao responder.

## Trazer os dados da Hetzner

Opcional. Leva o banco e os arquivos como estão; as sessões abertas caem, porque a chave das sessões é outra.

1. **Pare a API do Azure**, para ninguém gravar durante a carga: `az webapp stop -g rg-sindico-prod -n sindico-api-xxxxxx`.
2. **No servidor da Hetzner**, tire as duas cópias (os comandos de [deploy-hetzner.md](deploy-hetzner.md), "Cópia de segurança") e traga os dois arquivos para a sua máquina por `scp`. Nada é alterado lá.
3. **Abra o banco do Azure para a sua máquina**, só durante a carga:

   ```powershell
   az postgres flexible-server firewall-rule create -g rg-sindico-prod -n sindico-pg-xxxxxx --rule-name carga --start-ip-address SEU-IP --end-ip-address SEU-IP
   ```

4. **Carregue o banco.** A senha sai da configuração do app da API direto para uma variável, sem aparecer:

   ```powershell
   $env:PGPASSWORD = ((az webapp config appsettings list -g rg-sindico-prod -n sindico-api-xxxxxx --query "[?name=='ConnectionStrings__Postgres'].value | [0]" -o tsv) -replace '.*Password=([^;]+).*', '$1')
   docker run --rm -e PGPASSWORD -e PGSSLMODE=require -v "${PWD}:/dump" postgres:17-alpine pg_restore -h sindico-pg-xxxxxx.postgres.database.azure.com -U sindico -d sindico --clean --if-exists --no-owner --no-acl /dump/sindico-AAAA-MM-DD.dump
   $env:PGPASSWORD = $null
   ```

5. **Carregue os arquivos.** Descompacte o `.tgz` numa pasta vazia e envie:

   ```powershell
   mkdir arquivos; tar -xzf sindico-files-AAAA-MM-DD.tgz -C arquivos
   az storage blob upload-batch --account-name sindicofilesxxxxxx --destination files --source arquivos --auth-mode login
   ```

6. **Feche o banco e ligue a API:**

   ```powershell
   az postgres flexible-server firewall-rule delete -g rg-sindico-prod -n sindico-pg-xxxxxx --rule-name carga --yes
   az webapp start -g rg-sindico-prod -n sindico-api-xxxxxx
   ```

   Ao iniciar, a API aplica as migrações que a cópia ainda não tinha.

Do momento da cópia em diante, o que for escrito na Hetzner não vem junto. Por isso a ordem é: copiar, conferir o Azure, trocar o recebimento da Meta e avisar as pessoas do endereço novo no mesmo dia.

## Atualizar

1. `git push` na `main` e espere o fluxo `docker` terminar.
2. *Actions → deploy-azure → Run workflow*. Deixe `latest` ou ponha a etiqueta do commit (`sha-xxxxxxx`).

O fluxo troca a API primeiro, espera ela responder (as migrações rodam aí), troca o site e confere os dois. Para voltar a uma versão, rode de novo com a etiqueta antiga. Voltar a imagem não desfaz migração: se a versão nova mudou tabelas, restaure o banco junto.

Sem o GitHub, da sua máquina: `az webapp restart -g rg-sindico-prod -n sindico-api-xxxxxx` e o mesmo para o `web` baixam a `latest` de novo.

## Cópia de segurança

| O quê | Como | Guarda |
|---|---|---|
| Banco | O próprio Azure, sem nada a fazer: cópia contínua, restaura em qualquer minuto | 14 dias |
| Arquivos | O próprio Blob, sem nada a fazer: guarda toda versão de cada arquivo e segura o que for apagado | 30 dias para o apagado |
| Depósito de arquivos apagado inteiro | A conta de armazenamento segura o depósito apagado | 30 dias |

As cópias ficam na mesma região. Não há cópia em outra região: a região par de Brazil South fica nos Estados Unidos, e a escolha foi manter os dados no Brasil.

**Restaurar o banco de verdade.** Restaura-se sempre para um servidor novo, nunca por cima:

```powershell
az postgres flexible-server restore -g rg-sindico-prod -n sindico-pg-restaurado --source-server sindico-pg-xxxxxx --restore-time "2026-12-15T14:30:00Z"
```

A hora é em UTC (Brasília mais 3). Depois, no portal, app da API → *Variáveis de ambiente*, troque `Host=` em `ConnectionStrings__Postgres` para o servidor novo e salve (a API reinicia sozinha). O servidor antigo continua cobrando até ser apagado.

**Restaurar um arquivo.** No portal: conta de armazenamento → *Contêineres* → `files` → ligue *Mostrar blobs excluídos* → o arquivo → *Restaurar*. Para voltar a uma versão antiga, abra o arquivo → *Versões*.

## O que esta hospedagem ainda não faz

- **Não envia e-mail.** A entrada é só pela conta Google, como na Hetzner.
- **O banco aceita conexão de dentro do Azure inteiro**, não só do nosso app; o que protege é a senha longa e a conexão cifrada. Fechar numa rede privada é o próximo passo de segurança.
- **Não tem cofre de segredos (Key Vault).** Os segredos ficam nas variáveis de ambiente do app da API. É mais simples; o custo é que quem abre o app no portal os lê, e não há registro de quem leu.
- **Uma máquina só.** Se ela reinicia, o painel fica fora por um ou dois minutos, e um aviso publicado segundos antes pode não sair pelo WhatsApp (a fila vive em memória).
- **Não tem cache nem CDN.** O cache das respostas mais pedidas está planejado para uma etapa seguinte, no próprio Postgres, num schema separado. CDN não entra: os arquivos são privados, e a API confere a sessão antes de entregar cada um.

## Problemas comuns

| O que aparece | Causa provável | O que fazer |
|---|---|---|
| `provision.ps1` para em `AuthorizationFailed` | A sua conta não é dona da assinatura | Peça o papel Owner, ou rode com a conta que criou a assinatura |
| O banco não é criado: região ou tamanho indisponível para a assinatura | Assinatura nova com restrição em Brazil South | Abra um pedido de cota no portal (*Ajuda → Cotas*); costuma sair no mesmo dia |
| Site responde "Application Error" ou `:( ` logo depois do passo 2 | A imagem ainda está sendo baixada | Espere 5 minutos |
| Continua sem responder; o registro diz `unauthorized` ou `denied` ao baixar a imagem | Token do GHCR errado, vencido ou sem `read:packages` | Rode `set-registry.ps1` de novo |
| O site abre e a API (`/up` no endereço dela) dá 502 ou 504 | A API não subiu | Veja o registro: `az webapp log tail -g rg-sindico-prod -n sindico-api-xxxxxx` |
| O registro da API diz `Jwt:Key is missing` ou que falta a cadeia de conexão | Uma variável do app foi apagada | Rode `provision.ps1` de novo: ele recria o que falta (uma chave de sessão nova derruba as sessões abertas; uma senha de banco nova é trocada no servidor junto) |
| O site abre, mas toda tela diz "Sem conexão com o servidor"; o console do navegador fala em CORS | O endereço do site não está em `Cors__Origins` do app da API, ou `API_PUBLIC` do app do site aponta para outro lugar | Rode `domain.ps1 -Bind` de novo; ele regrava os dois |
| O registro da API diz que não conseguiu conectar ao banco | Banco parado, ou a regra de entrada do Azure foi apagada | `az postgres flexible-server show`; rode `provision.ps1` de novo |
| Enviar ou baixar arquivo dá erro, e o registro da API diz `AuthorizationPermissionMismatch` ou 403 do armazenamento | A API ainda não tem permissão no depósito, ou a permissão nova demorou a valer | Espere 5 minutos; se continuar, rode `provision.ps1` de novo |
| `restore-test.ps1` ou a carga de arquivos falha com 403 | A sua conta ainda não tem permissão nos arquivos | Rode `provision.ps1` de novo e espere alguns minutos |
| `domain.ps1 -Bind` recusa o endereço | O `TXT asuid.` ou o `CNAME` ainda não propagou | Confira com `nslookup -type=TXT asuid.painel.seudominio.com.br` e tente de novo |
| O certificado não sai | O `CNAME` passa por um intermediário (nuvem laranja da Cloudflare ligada) | Deixe o registro como "somente DNS" |
| Botão do Google não aparece, ou `origin_mismatch` | Endereço do site fora das origens autorizadas (vale também para o endereço provisório) | Passo 4 |
| A Meta recusa o endereço de recebimento ao salvar | Falta `MetaAppSecret` ou `MetaVerifyToken`, ou o token digitado na Meta é outro | Rode `set-secret.ps1` de novo para os dois |
| Mensagem chega e ninguém responde | Token de acesso vencido ou sem acesso ao número novo; o registro diz "Meta refused a WhatsApp message" com o código | Gere o token do usuário do sistema e rode `set-secret.ps1 -Name MetaAccessToken` |
| Erro 133010 no registro | O número não foi registrado | "Na Meta", item 4 |
| Aviso publicado e a tela mostra "falharam" | Modelo com outro nome, não aprovado, ou conta sem forma de pagamento | Confira `MetaNoticeTemplate` e o estado do modelo |
| O fluxo `deploy-azure` falha no login | As variáveis do repositório não existem, ou o fluxo rodou fora da `main` | Passo 6; rode a partir da `main` |

Os demais problemas de entrada e de conversa são os mesmos de [deploy-hetzner.md](deploy-hetzner.md).

## O que foi conferido

Em 10/12/2026, antes de criar os recursos:

- Os scripts passam na verificação de sintaxe, e os nomes dos parâmetros foram conferidos contra a ajuda do Azure CLI 2.90.
- A API com as mudanças desta hospedagem (arquivos em Blob, migração ao iniciar, CORS) compila e passa em todos os testes: 744 de unidade, 10 de arquitetura e 119 de integração, entre eles 7 da guarda em Blob contra o emulador Azurite.
- A imagem do site constrói e foi conferida nos dois modos: sem `API_PUBLIC` a página chama `/api` (Hetzner); com `API_PUBLIC` a página e a política de segurança apontam para o endereço da API.

Ainda não conferido: os scripts contra o Azure de verdade, a identidade do app lendo o Blob, o CORS entre os dois endereços e o fluxo `deploy-azure`. Esta seção é atualizada a cada passo feito de verdade.
