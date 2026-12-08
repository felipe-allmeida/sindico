# Subir o painel no servidor da Hetzner

Primeira hospedagem do painel: o mesmo servidor e o mesmo jeito do pd-crm (Portainer e Nginx Proxy Manager), com entrada pela conta Google. O Azure continua sendo o destino depois do piloto (ver [arquitetura.md](arquitetura.md)).

Neste texto, `painel.seudominio.com.br` é o endereço escolhido para o painel. Troque pelo endereço de verdade.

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

Crie o registro `A` de `painel.seudominio.com.br` para o IP do servidor e espere propagar.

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

- **Domain Names:** `painel.seudominio.com.br`
- **Scheme:** `http` · **Forward Hostname:** `sindico-web` · **Forward Port:** `80`
- Ligue *Block Common Exploits*.
- Aba **SSL:** peça um certificado novo do Let's Encrypt e ligue *Force SSL* e *HTTP/2*.

### 6. Google

No Google Cloud Console, em *APIs e serviços → Credenciais*, abra o Client ID e acrescente `https://painel.seudominio.com.br` em **Origens JavaScript autorizadas**. Não há URL de retorno: o botão devolve um comprovante para a própria página, e a API confere esse comprovante com o Google.

### 7. Primeiro acesso

1. Abra `https://painel.seudominio.com.br` e entre com a conta de `ADMIN_EMAIL`. Ela cai na tela dos prédios.
2. Crie o prédio e informe o e-mail do síndico. Esse e-mail precisa ser uma conta Google.
3. O síndico entra com o Google e cadastra as pessoas do prédio.

Quem não está cadastrado em nenhum prédio não entra, mesmo com conta Google válida.

## Atualizar

1. `git push` na `main` e espere o workflow `docker` terminar.
2. No Portainer, abra a pilha → *Update the stack* com *Re-pull image* ligado.

O `migrate` roda de novo antes da API. Para voltar a uma versão anterior, ponha em `IMAGE_TAG` a etiqueta do commit (`sha-xxxxxxx`, publicada a cada envio) e atualize a pilha. Voltar a imagem não desfaz migração de banco: se a versão nova mudou tabelas, restaure a cópia do banco junto.

## Cópia de segurança

São dois volumes, e os dois importam: o banco (`sindico_pg_data`) e os arquivos enviados (`sindico_files`: comprovantes, orçamentos, documentos e fotos das visitas).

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
- **Não tem WhatsApp.** A ligação com a Meta entra na etapa seguinte.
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
| "Este e-mail não está ligado a nenhum condomínio" | A conta Google não está cadastrada em nenhum prédio | O síndico cadastra a pessoa com esse e-mail |

## Conferir as imagens na sua máquina

```bash
docker build -f src/Sindico.Api/Dockerfile -t sindico-api:local .
docker build -t sindico-web:local web
```

Em 08/12/2026 a pilha deste arquivo foi subida numa máquina local com valores de teste: a migração rodou, a API ficou saudável, o site abriu, `/api` chegou à API e o botão do Google apareceu sem erro no console.
