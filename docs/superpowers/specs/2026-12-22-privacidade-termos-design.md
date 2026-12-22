# Política de Privacidade e Termos de Serviço — desenho

Data: 22/12/2026. Responsável: Felipe de Almeida. Aprovado em 22/12/2026.

## Por quê

Para publicar o app na Meta (WhatsApp), é preciso informar o endereço público da Política de Privacidade e, em alguns casos, o das instruções de exclusão de dados. Além disso, a LGPD exige que síndicos e moradores saibam quem trata os dados deles, para quê, com quem são compartilhados e como pedir acesso ou exclusão. Hoje o projeto não tem nada disso.

A Pampa Devs quer, mais adiante, ter os próprios síndicos (sindicatura profissional). O texto precisa valer desde já para os dois papéis.

## Objetivos

- Duas páginas públicas, sem login e sem JavaScript para ler: `/privacidade` e `/termos`.
- Uma âncora fixa para a exclusão de dados: `/privacidade#exclusao`, o endereço informado à Meta.
- Links para as duas páginas no rodapé de todas as landings e da página 404, na tela de entrada e no painel.
- Texto fiel ao que o sistema faz hoje.

## Fora do escopo

- Versão em inglês.
- Aviso de cookies (banner).
- Enviar o link da política na primeira mensagem do WhatsApp. Fica como próximo passo.
- Exclusão automática dos dados de um condomínio ao fim do contrato. A política descreve o prazo, mas a exclusão é feita à mão até existir a rotina.

## O que não pode acontecer

- A página prometer algo que o sistema não faz, ou esconder algo que ele faz: dados nos EUA, mensagens lidas por IA, sessões gravadas pelo Clarity.
- O texto publicado ficar diferente do que o advogado aprovou.
- O e-mail pessoal do Felipe aparecer na página.

## Restrições

- O AGENTS.md manda escrever em inglês todo texto que aparece para as pessoas, com o português vindo de `web/src/i18n/pt-BR.ts`. O texto jurídico abre uma exceção (ver Caminhos), que precisa ser registrada no próprio AGENTS.md.
- As páginas seguem o padrão das landings: HTML gerado no build por `scripts/build-landing.mjs`, servido pelo nginx sem extensão, com URL canônica e entrada no sitemap.
- O texto vai para a revisão de um advogado antes de ser tratado como definitivo. A primeira versão vai ao ar para a Meta e diz a data da última atualização.

## Caminhos considerados

1. **Pela tradução, como o resto do site.** Cada parágrafo é escrito em inglês no código e traduzido no `pt-BR.ts`. Segue a regra à risca e gera uma versão em inglês, mas o texto jurídico existe duas vezes, fica misturado com os textos de tela, e cada ajuste do advogado vira duas edições.
2. **Como documento, só em português (escolhido).** `web/src/legal/privacidade.md` e `web/src/legal/termos.md`, transformados em HTML no build com o mesmo cabeçalho e rodapé das landings. Títulos, menus e metadados continuam pela tradução. É um texto só, fácil de comparar com o que o advogado devolver. Exige a exceção no AGENTS.md e uma biblioteca pequena de markdown usada só no build.
3. **Google Docs público.** Descartado: fica fora do site, não guarda histórico e parece pouco sério na revisão da Meta.

O caminho 2 foi escolha do Claude, depois que o Felipe pediu para seguir: texto jurídico é documento, não frase de tela.

## Quem responde por cada dado

| Dados | Papel da Pampa Devs |
|---|---|
| Conta de acesso: nome, e-mail, senha ou entrada pelo Google, aparelhos lembrados. A conta é a mesma em todos os prédios | Controladora |
| Site: visitas, Microsoft Clarity, contatos de venda | Controladora |
| Segurança: registros técnicos e auditoria de acesso | Controladora |
| Dados de cada prédio: unidades, moradores, conversas no WhatsApp, chamados, reservas, votações, finanças, documentos, funcionários, visitas | Operadora. O condomínio é o controlador |
| Quando a Pampa Devs é a síndica do prédio | Representante legal do condomínio, que continua controlador. O morador fala com a Pampa Devs nos dois papéis |

## Política de Privacidade — conteúdo

1. **Quem somos:** PAMPA DEVS - CONSULTORIA E DESENVOLVIMENTO DE TI LTDA ("Pampa Devs"), CNPJ 61.102.377/0001-46. Encarregado: Felipe de Almeida. Contato: `privacidade@pampadevs.com`.
2. **A quem vale:** visitantes do site, síndicos, equipe, conselheiros e moradores de prédios que usam o Gestão Inteligente, e quem escreve para o número do WhatsApp.
3. **Os dois papéis:** a tabela acima, em linguagem simples, mais o parágrafo sobre a sindicatura profissional.
4. **Que dados tratamos e por quê:** por grupo, com a base legal (execução de contrato, legítimo interesse, obrigação legal, consentimento só onde couber). Detalhes que o texto deve citar:
   - Mensagem de número desconhecido não é guardada.
   - O histórico da conversa não guarda o telefone e é o registro do atendimento do prédio.
   - Fotos e documentos enviados pelo WhatsApp viram anexos do chamado, e só a equipe e quem abriu o chamado os leem.
   - Morador não vê dados pessoais dos vizinhos.
5. **Com quem compartilhamos (operadores):**
   - Microsoft Azure: hospedagem, banco e arquivos, nos EUA (West US 3).
   - Meta: entrega das mensagens do WhatsApp.
   - Anthropic: interpreta as mensagens para entender o pedido.
   - Google: entrada com conta Google.
   - Microsoft Clarity: gravação de sessões com o conteúdo mascarado no painel.
   - Application Insights: registros técnicos.
   - Nenhum dado é vendido nem usado para publicidade.
6. **Transferência internacional:** os dados ficam nos EUA, com as garantias dos contratos desses fornecedores (LGPD, art. 33).
7. **Por quanto tempo guardamos** (prazos são escolha do Claude; ver lista no fim):
   - Conta: enquanto existir. Apagada a pedido, exceto o que a lei manda guardar.
   - Dados do prédio: enquanto durar o contrato do condomínio e por até 90 dias depois, para o condomínio pedir uma cópia. Depois disso são apagados.
   - Cópias de segurança: o banco volta até 7 dias atrás, e arquivos apagados ficam guardados por 30 dias.
   - Rascunho de arquivo no WhatsApp: apagado um dia depois de vencer (30 minutos).
8. **Seus direitos (art. 18):** acesso, correção, exclusão, portabilidade, informação sobre compartilhamento e revogação do consentimento. Como pedir: e-mail para `privacidade@pampadevs.com`. Se o pedido for sobre dados do prédio, a Pampa Devs encaminha ao condomínio e ajuda a cumprir. Prazo de resposta: 15 dias.
9. **Como excluir seus dados (`#exclusao`):** passo a passo para o morador (pedir ao síndico ou escrever para `privacidade@`), para o síndico (remover a pessoa no painel ou pedir) e para quem entrou com Google ou Facebook. Diz o que é apagado, o que fica por obrigação legal e em quanto tempo.
10. **Segurança:** HTTPS, banco sem senha (identidade do Azure), acesso por papel, auditoria de quem lê dados pessoais.
11. **Crianças:** o serviço não é feito para menores de 18 anos. Dados de menores, como moradores de uma unidade, entram só pelo condomínio.
12. **Mudanças nesta política:** data da última atualização no topo, e aviso por e-mail aos síndicos em caso de mudança relevante.

## Termos de Serviço — conteúdo

1. **O que é o serviço:** o Gestão Inteligente, da Pampa Devs. Painel para o síndico e a equipe, e atendimento aos moradores pelo WhatsApp.
2. **Quem contrata e quem usa:** o condomínio (ou a empresa de sindicatura) contrata, e síndico, equipe, conselheiros e moradores usam. As condições comerciais ficam no contrato com o condomínio, e estes termos regem o uso.
3. **Conta:** pessoal e intransferível. Só entra quem foi cadastrado por um prédio. O síndico concede os papéis.
4. **Uso aceitável:** proibido usar para assédio, conteúdo ilegal, tentar acessar dados de outros prédios ou vizinhos, ou sobrecarregar o serviço.
5. **WhatsApp e assistente automática:**
   - As respostas são automáticas, e o que ela registra (chamado, reserva, voto) vale como pedido ao condomínio.
   - **Não é serviço de emergência:** em perigo, ligar 193 ou 190.
6. **O sistema não movimenta dinheiro:** ele registra e organiza, mas não paga, não cobra e não transfere valores.
7. **Responsabilidades:**
   - O condomínio responde pelos dados que cadastra e pelas decisões que toma.
   - A Pampa Devs responde por manter o serviço e os dados seguros.
8. **Disponibilidade:** busca manter o serviço no ar, sem garantia de funcionamento ininterrupto, e avisa sobre manutenções planejadas.
9. **Propriedade intelectual:** o software é da Pampa Devs. Os dados do prédio são do condomínio.
10. **Suspensão e fim:** o serviço pode ser suspenso em caso de uso indevido. Ao fim do contrato, o condomínio tem 90 dias para pedir uma cópia dos dados.
11. **Limite de responsabilidade:** nos limites da lei, sem afastar os direitos do consumidor quando a lei os garantir.
12. **Mudanças nos termos:** aviso com antecedência.
13. **Lei e foro:** lei brasileira, foro da comarca de Porto Alegre/RS.
14. **Contato:** `contato@pampadevs.com` e `privacidade@pampadevs.com`.

## Como fica no site

- `web/src/legal/privacidade.md` e `termos.md`, em português, com "Última atualização: 22/12/2026" no topo. Sem HTML solto dentro do markdown.
- **Build:** `scripts/build-landing.mjs` transforma os arquivos em HTML com `marked` (dependência de desenvolvimento, usada só no build). Cada título ganha um `id` estável, e a seção de exclusão fica com `id="exclusao"`. O resultado entra numa página com o cabeçalho e o rodapé das landings e é gravado em `dist/privacidade.html` e `dist/termos.html`.
- **Página:** largura de leitura confortável e índice no topo com links para as seções. Título e descrição da página (meta tags) vêm da tradução. A página tem URL canônica e entra no sitemap.
- **nginx:** serve `/privacidade` e `/termos` como as outras landings, inclusive o 301 da barra final e do `.html`.
- **Links:**
  - Rodapé de todas as landings e da 404: "Privacidade" e "Termos".
  - Tela de entrada: uma linha pequena, "Ao entrar, você concorda com os Termos de Serviço e a Política de Privacidade".
  - Painel: os dois links em Minha conta.
- **AGENTS.md:** acrescentar que os textos jurídicos em `web/src/legal/` são documentos em português, fora da tradução.
- **Testes:**
  - As duas páginas são geradas, com título, data, `id="exclusao"` e `privacidade@pampadevs.com`.
  - O sitemap lista as duas.
  - O nginx tem as rotas.
  - O rodapé e a tela de entrada têm os links.
  - O markdown não tem HTML solto.

## Escolhas do Claude a conferir

- Caminho 2 (texto como documento em português).
- Prazo de 90 dias depois do fim do contrato para devolver ou apagar os dados do prédio.
- Prazo de resposta de 15 dias aos pedidos do titular.
- Foro de Porto Alegre/RS.
- Idade mínima de 18 anos para ter conta.

## Fica para quem implementa

- O layout exato da página jurídica, reaproveitando o cabeçalho e o rodapé das landings.
- A redação final, dentro do conteúdo acima.
