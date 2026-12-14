# Subir o painel no servidor da Hetzner

Primeira hospedagem do painel: o mesmo servidor e o mesmo jeito do pd-crm (Portainer e Nginx Proxy Manager), com entrada pela conta Google. O Azure continua sendo o destino depois do piloto (ver [arquitetura.md](arquitetura.md)).

O endereço do painel é `sindico.pampadevs.com`.

## Como funciona

```
git push main
   └─ GitHub Actions (.github/workflows/docker.yml) constrói duas imagens e publica no GHCR
        ghcr.io/felipe-allmeida/sindico/api   o programa .NET (API e migração)
        ghcr.io/felipe-allmeida/sindico/web   o site, servido por nginx

Servidor (Portainer, arquivo deploy/docker-compose.prod.yml)
   postgres   banco, só na rede interna
   migrate    aplica as migrações pendentes e termina
   api        só na rede interna, começa depois do migrate
   web        nginx: serve o site e manda /api para a api; é o único que o Nginx Proxy Manager enxerga
```

O servidor não compila nada, só baixa as imagens. O navegador fala com um endereço só: o site e a API saem do mesmo lugar, então não há configuração de CORS.

## O que precisa existir antes

| Item | Onde | Observação |
|---|---|---|
| Endereço do painel | DNS do domínio | Registro `A` apontando para o IP do servidor |
| Client ID do Google | Google Cloud Console, o mesmo projeto do pd-crm | Valor público, termina em `.apps.googleusercontent.com` |
| Token de leitura do GHCR | GitHub → Settings → Developer settings → Personal access tokens | Só o escopo `read:packages`; o repositório é privado, então as imagens também são |

## Primeira vez

### 1. DNS

Crie o registro `A` de `sindico.pampadevs.com` para o IP do servidor e espere propagar.

### 2. Imagens

Um `git push` na `main` dispara o workflow `docker`. Confira em *Actions* que ele terminou e, em *Packages* do repositório, que existem `sindico/api` e `sindico/web`. Também dá para rodar o workflow à mão (*Run workflow*).

### 3. Credencial do GHCR no Portainer

*Registries → Add registry → Custom*: endereço `ghcr.io`, usuário do GitHub e, na senha, o token com `read:packages`. Se já existe uma credencial do `ghcr.io` do pd-crm, confira se o token dela enxerga os pacotes da conta `felipe-allmeida`; se não, crie outra.

### 4. Pilha no Portainer

*Stacks → Add stack*, nome `sindico`, e cole o conteúdo de `deploy/docker-compose.prod.yml` (ou aponte para o repositório). Em *Environment variables*, preencha:

| Variável | Valor |
|---|---|
| `POSTGRES_PASSWORD` | Senha longa e aleatória, só desta pilha |
| `JWT_KEY` | Pelo menos 32 caracteres aleatórios (`openssl rand -hex 32`). Trocar depois derruba todas as sessões |
| `ADMIN_EMAIL` | A conta Google do administrador do serviço |
| `GOOGLE_CLIENT_ID` | O Client ID do Google |
| `PROXY_NETWORK` | Só se a rede do Nginx Proxy Manager não se chamar `ghost_web` |

Os valores ficam no Portainer. Nenhum deles vai para o repositório nem para conversas.

Ao subir, espere o `migrate` terminar com sucesso e a `api` ficar saudável (`healthy`). O `web` só começa depois disso.

### 5. Nginx Proxy Manager

*Hosts → Proxy Hosts → Add Proxy Host*:

- **Domain Names:** `sindico.pampadevs.com`
- **Scheme:** `http` · **Forward Hostname:** `sindico-web` · **Forward Port:** `80`
- Ligue *Block Common Exploits*.
- Aba **SSL:** peça um certificado novo do Let's Encrypt e ligue *Force SSL* e *HTTP/2*.

### 6. Google

No Google Cloud Console, em *APIs e serviços → Credenciais*, abra o Client ID e acrescente `https://sindico.pampadevs.com` em **Origens JavaScript autorizadas**. Não há URL de retorno: o botão devolve um comprovante para a própria página, e a API confere esse comprovante com o Google.

### 7. Primeiro acesso

1. Abra `https://sindico.pampadevs.com/app` e entre com a conta de `ADMIN_EMAIL`. Ela cai na tela dos prédios.
2. Crie o prédio e informe o e-mail do síndico. Esse e-mail precisa ser uma conta Google.
3. O síndico entra com o Google e cadastra as pessoas do prédio.

Quem não está cadastrado em nenhum prédio não entra, mesmo com conta Google válida.

## Ligar o WhatsApp

O painel conversa com as pessoas pelo WhatsApp Cloud API da Meta. O que a conversa faz e as regras dela estão em [arquitetura.md](arquitetura.md). Aqui fica só a ligação.

### 1. Valores no Portainer

Na pilha, preencha e atualize:

| Variável | De onde vem |
|---|---|
| `META_PHONE_NUMBER_ID` | *WhatsApp → Configuração da API*, "Identificação do número de telefone" |
| `META_ACCESS_TOKEN` | Token de um usuário do sistema (*Configurações do negócio → Usuários do sistema*), com `whatsapp_business_messaging` e `whatsapp_business_management`. O token da tela de Configuração da API vence em 24 horas |
| `META_APP_SECRET` | *Configurações do app → Básico*, "Chave secreta do app" |
| `META_VERIFY_TOKEN` | Um texto aleatório inventado por você |
| `ANTHROPIC_API_KEY` | Opcional. Chave da API da Anthropic, criada no console da Anthropic. Com ela a pessoa escreve com as próprias palavras e o menu numerado não aparece; sem ela (ou se a chamada falhar, por falta de crédito por exemplo) a conversa é só o menu numerado. A mesma chave lê os documentos escaneados e responde perguntas com eles |

Sem a chave secreta e o token de verificação, o painel recusa toda chamada no endereço do webhook. Sem o número e o token de acesso, ele recebe a mensagem e não responde (fica um aviso no registro da API).

### 2. Webhook na Meta

Em *Casos de uso → Personalizar → Configuração*:

- **URL de callback:** `https://sindico.pampadevs.com/api/webhooks/meta`
- **Verificar token:** o mesmo texto de `META_VERIFY_TOKEN`
- Clique em *Verificar e salvar*. A Meta chama o endereço na hora; só funciona com a pilha já atualizada.
- Na lista de campos, assine **`messages`**.

O app da Meta tem um endereço de webhook só.

### 3. Cadastrar o celular das pessoas

No painel, em *Pessoas*, o síndico cadastra o celular de cada pessoa. Só número cadastrado é reconhecido; qualquer outro recebe uma resposta fixa e não vê nada do prédio.

Com número de teste da Meta, só os telefones adicionados como destinatários em *Configuração da API* recebem resposta (até cinco).

### 4. Modelo de mensagem para avisos

A Meta só deixa mandar texto livre para quem escreveu nas últimas 24 horas. Para as outras pessoas, o painel manda um modelo aprovado, que só diz que há um aviso; o aviso e os arquivos chegam quando a pessoa responde.

No Gerenciador do WhatsApp, em *Modelos de mensagem → Criar modelo*:

- **Categoria:** Utilidade. **Idioma:** Português (BR). **Nome:** `novo_aviso`.
- **Corpo:** `Há um aviso novo do {{1}}: {{2}}. Responda esta mensagem para receber o aviso completo.` Nos exemplos, use o nome de um prédio e um título de aviso.
- **Botão** (opcional): resposta rápida "Ver aviso".

Depois de aprovado, ponha o nome em `META_NOTICE_TEMPLATE` e atualize a pilha. Sem essa variável nenhum modelo é enviado: quem não escreveu no último dia recebe o aviso na próxima vez que escrever. Modelo enviado é cobrado pela Meta por mensagem e, fora do número de teste, exige forma de pagamento na conta.

### 5. Testar

Mande "Oi" do seu WhatsApp para o número de teste. Com a chave da Anthropic, a resposta abre com a linha "Assistente virtual · nome do prédio" e pergunta como ajudar; sem a chave, a resposta é o menu numerado do prédio. Antes disso dá para testar tudo sem a Meta, no *Simulador de conversa* da tela do administrador.

Se a mensagem não chega no painel com o app "Não publicado", publique o app (pede uma URL de política de privacidade em *Configurações do app → Básico*).

## Atualizar

1. `git push` na `main` e espere o workflow `docker` terminar.
2. No Portainer, abra a pilha → *Update the stack* com *Re-pull image* ligado.

O `migrate` roda de novo antes da API. Para voltar a uma versão anterior, ponha em `IMAGE_TAG` a etiqueta do commit (`sha-xxxxxxx`, publicada a cada envio) e atualize a pilha. Voltar a imagem não desfaz migração de banco: se a versão nova mudou tabelas, restaure a cópia do banco junto.

## Cópia de segurança

São dois volumes, e os dois importam: o banco (`sindico_pg_data`) e os arquivos enviados (`sindico_files`: comprovantes, orçamentos, documentos, fotos das visitas e das áreas comuns, e os arquivos de chamados e avisos).

```bash
# banco
docker exec sindico-postgres-1 pg_dump -U sindico -Fc sindico > sindico-$(date +%F).dump

# arquivos
docker run --rm -v sindico_files:/data:ro -v "$PWD":/out alpine tar czf /out/sindico-files-$(date +%F).tgz -C /data .
```

Guarde as cópias fora do servidor. Para restaurar o banco: `docker exec -i sindico-postgres-1 pg_restore -U sindico -d sindico --clean < arquivo.dump`.

Ainda não há cópia automática. Antes de ter dado de prédio de verdade, agende esses dois comandos (cron do servidor) e teste uma restauração.

## O que esta hospedagem ainda não faz

- **Não envia e-mail.** A entrada por código fica desligada sozinha e a tela mostra só o botão do Google. Por isso todo mundo que usa o site precisa de conta Google no e-mail cadastrado.
- **Não tem cópia de segurança automática** nem aviso quando o serviço cai.
- **Uma pessoa em mais de um prédio** ainda não consegue escolher o prédio na tela de entrada.

## Problemas comuns

| O que aparece | Causa provável | O que fazer |
|---|---|---|
| A pilha não sobe: `set POSTGRES_PASSWORD` (ou `JWT_KEY`, `ADMIN_EMAIL`) | Variável obrigatória vazia | Preencha no Portainer |
| `api` reinicia e o registro diz `Jwt:Key is missing or shorter than 32 characters` | `JWT_KEY` curta | Use 32 caracteres ou mais |
| `migrate` termina com erro | Banco ainda não aceitava conexão, ou a senha mudou depois de o volume existir | Atualize a pilha de novo; a senha do banco vale a da primeira subida do volume |
| Erro ao baixar a imagem (`denied` ou `unauthorized`) | Credencial do GHCR faltando ou sem `read:packages` | Passo 3 |
| 502 no endereço do painel | `sindico-web` fora da rede do Nginx Proxy Manager, ou nome e porta errados | `docker network ls`, acerte `PROXY_NETWORK` e o *Forward Hostname* |
| Rede `ghost_web` não encontrada | O nome da rede no servidor é outro | Ponha o nome certo em `PROXY_NETWORK` |
| Botão do Google não aparece, ou o Google mostra `origin_mismatch` | Endereço do painel fora das origens autorizadas | Passo 6 |
| A tela diz que a entrada está indisponível | `GOOGLE_CLIENT_ID` vazio | Preencha e atualize a pilha |
| "O Google não confirmou esta entrada" | O Client ID da pilha não é o mesmo do botão, ou o relógio do servidor está errado | Confira `GOOGLE_CLIENT_ID` |
| A Meta recusa o webhook ao salvar | Pilha sem `META_APP_SECRET` ou `META_VERIFY_TOKEN`, ou token diferente do digitado na Meta | Confira as duas variáveis e atualize a pilha |
| Mensagem chega e ninguém responde | `META_ACCESS_TOKEN` vencido (o de 24 horas) ou sem permissão; o registro da API diz "Meta refused a WhatsApp message" com o código de erro da Meta (131005 foi token sem acesso) | Gere o token do usuário do sistema |
| Aviso publicado e a tela mostra "falharam" | A Meta recusou o modelo: nome errado em `META_NOTICE_TEMPLATE`, modelo ainda não aprovado ou conta sem forma de pagamento | Veja o código de erro no registro da API |
| Texto livre cai sempre no menu | `ANTHROPIC_API_KEY` vazia ou inválida, ou conta sem crédito; o registro da API diz "The interpreter could not read a message" | Confira a chave e o saldo no console da Anthropic |
| "Este número não está cadastrado em nenhum prédio" | O celular não está no cadastro da pessoa | Cadastre em *Pessoas* |
| "Este e-mail não está ligado a nenhum condomínio" | A conta Google não está cadastrada em nenhum prédio | O síndico cadastra a pessoa com esse e-mail |

## Conferir as imagens na sua máquina

```bash
docker build -f src/Sindico.Api/Dockerfile -t sindico-api:local .
docker build -t sindico-web:local web
```

Em 08/12/2026 a pilha deste arquivo foi subida numa máquina local com valores de teste: a migração rodou, a API ficou saudável, o site abriu, `/api` chegou à API e o botão do Google apareceu sem erro no console.
