# Roadmap

Escrito em 10/12/2026. É a lista do que falta para o sistema ser vendido como software por assinatura a síndicos profissionais e administradoras pequenas, na ordem combinada com o dono do projeto. O que já existe está no [README](../README.md); como cada parte funciona, em [arquitetura.md](arquitetura.md).

Cada marco tem um "pronto quando", que é o teste para dizer que acabou. Marque o item com `[x]` quando estiver no ar, não quando o código estiver escrito.

## Resumo

| Marco | O que entrega | Depende de |
|---|---|---|
| 1. Segundo prédio sem dor | Cadastrar um prédio novo em minutos, com segurança | Nada |
| 2. Custo da IA sob controle | Responder dúvida sem gastar a mensalidade | Nada; pode andar junto com o marco 1 |
| 3. O que faz o síndico escolher o nosso | Contas sem digitar, urgência, relatório com a marca, assembleia | Marco 1 |
| 4. Depois da validação | WhatsApp para os clientes e hospedagem no Brasil | Primeiros síndicos usando e aprovando |
| 5. Vender sem o dono no meio | Cobrança automática e cadastro pelo próprio cliente | Marco 4 |

## Marco 1: segundo prédio sem dor

Hoje o dono do projeto cria o prédio e dá o acesso ao síndico. Isso continua assim neste marco. O que falta é o cadastro não depender de digitação e o sistema aguentar mais de um cliente com segurança.

- [ ] Importar unidades e pessoas de uma planilha ou PDF, com a IA extraindo as linhas e a equipe conferindo antes de gravar.
- [x] Corrigir cadastro: editar e apagar unidade, remover pessoa, trocar papel e e-mail.
- [ ] Criar o prédio e dar o acesso de síndico em um passo só, pela tela do administrador.
- [x] Varredura automática de isolamento entre prédios: um teste que tenta ler dados de outro prédio em cada rota (`tests/Sindico.IntegrationTests/TenantIsolation`).
- [x] Freio de tentativas no login: limite por e-mail e por endereço no pedido de código, e por endereço na digitação do código, na entrada pelo Google, na renovação do aparelho lembrado e no webhook da Meta.
- [ ] Cópia de segurança do banco e dos arquivos, com uma restauração testada.

**Pronto quando:** um prédio de 60 unidades sai da planilha do síndico e fica pronto para uso em menos de 30 minutos, e a varredura de isolamento roda a cada mudança no código.

## Marco 2: custo da IA sob controle

A pergunta sobre documento manda a biblioteca inteira do prédio ao modelo. A estimativa de 09/12/2026 é de cerca de R$ 0,60 por dúvida respondida, o que consome o preço proposto de R$ 6 por apartamento. O modelo que responde continua sendo o Sonnet, porque o Haiku responde pior; o que muda é quanto se manda e quantas vezes.

- [x] Medir o custo real por dúvida no piloto, antes e depois de cada mudança.
- [ ] Guardar a resposta: pergunta já respondida vira informação do prédio e a próxima igual sai do banco, sem modelo.
- [ ] Escolher antes de ler: o Haiku aponta quais documentos importam e o Sonnet lê só esses.
- [x] Cache da biblioteca com duração de uma hora em vez de minutos.
- [ ] Teto de gasto por prédio no mês, com aviso ao administrador.

**Pronto quando:** o custo de IA de um prédio fica abaixo de 10% da mensalidade dele, medido em um mês de uso real. O número de 10% é proposta; confirmar quando houver medição.

## Marco 3: o que faz o síndico escolher o nosso

No painel da administradora que vimos, só estava em uso o que era alimentado sem digitação. O resto estava vazio. Este marco tira a digitação das contas e entrega o que o síndico mostra ao prédio.

- [ ] Contas sem digitar: importar o extrato em Excel da administradora e virar entradas e saídas do mês, com a equipe conferindo.
- [x] Chamado urgente: a mensagem marcada como emergência abre o chamado como urgente e avisa por e-mail, na hora, a equipe e o síndico daquele prédio; a equipe marca e desmarca no site, e o chamado urgente vem primeiro na lista e no Início. **Pendente:** o aviso por SMS, até escolher o serviço (ver decisões em aberto). Aviso por WhatsApp entra no marco 4, porque mensagem que o sistema inicia precisa de modelo aprovado pela Meta.
- [ ] Relatório do mês com a marca do cliente (nome e logotipo do síndico ou da administradora).
- [ ] Apoio à assembleia, ordinária (AGO) e extraordinária (AGE): pauta, edital de convocação, lista de presença e ata a partir da gravação ou das anotações.
- [ ] Conversa do morador completa: consultar as contas da parte dele, responder a pesquisa e mandar áudio.

**Pronto quando:** um síndico fecha o mês de um prédio (contas, relatório e convocação de assembleia) sem digitar lançamento por lançamento.

## Marco 4: depois da validação

Só começa quando os primeiros síndicos estiverem usando e disserem que pagariam.

- [ ] WhatsApp ligado na Meta para os prédios dos clientes, com os modelos de mensagem aprovados.
- [ ] Aviso de urgência e avisos do prédio saindo pelo WhatsApp.
- [ ] Hospedagem no Azure, região Brazil South, para os dados dos moradores ficarem no Brasil.
- [ ] Contrato de assinatura e de tratamento de dados, revisados por advogado.

**Pronto quando:** três síndicos de fora do círculo próximo usam o sistema com moradores reais pelo WhatsApp.

## Marco 5: vender sem o dono no meio

- [ ] Conta do cliente com a carteira dele: o síndico vê só os prédios dele e cria um prédio novo sozinho.
- [ ] Cobrança automática da assinatura, por prédio.
- [x] Enquete para os moradores: a equipe abre e encerra no site, o morador vota no site e pelo WhatsApp.

**Pronto quando:** um síndico se cadastra, cria um prédio e paga a primeira mensalidade sem ninguém da equipe intervir.

## O que fica de fora

Boleto e cobrança de condomínio, portaria, encomendas, leitura de gás e água e cadastro de veículos e pets. É onde os concorrentes grandes já estão, a preço muito baixo, e onde os módulos estavam vazios no painel que vimos (ver [concorrentes.md](concorrentes.md)). O sistema continua sem movimentar dinheiro.

O servidor MCP para o síndico operar o prédio por conversa segue como fase 2, sem data.

## Decisões que ainda travam itens

- Preço: R$ 6 por apartamento por mês é hipótese, não testada com cliente.
- Se a receita aparece por unidade ou só somada nas contas (pesa na importação do extrato).
- Qual serviço de SMS usar para o aviso de urgência.
- As decisões em aberto de [arquitetura.md](arquitetura.md) continuam valendo.
