# Roadmap

Escrito em 10/12/2026. É a lista do que falta para o sistema ser vendido como software por assinatura a síndicos profissionais e administradoras pequenas, na ordem combinada com o dono do projeto. Quem são os potenciais clientes e o que cada um pediu está em [clientes/](clientes/README.md). O que já existe está no [README](../README.md); como cada parte funciona, em [arquitetura.md](arquitetura.md).

Atualizado em 10/12/2026 com a conversa com o síndico do prédio piloto. O que veio dela está marcado com *(conversa com o síndico)*. Conferido contra o código em 17/12/2026.

Cada marco tem um "pronto quando", que é o teste para dizer que acabou. Marque o item com `[x]` quando estiver no ar, não quando o código estiver escrito.

## Regra para toda tela: celular primeiro

Decidido pelo dono do projeto em 10/12/2026. Toda tela, nova ou alterada, é desenhada primeiro para o celular e depois ampliada para o computador. Isso vale também para as telas do síndico e da equipe, não só para as do morador: o síndico autoriza, confere e responde andando pelo prédio.

- Tela nova só está pronta depois de conferida em largura de celular (375 px), sem rolagem para o lado e com botões que cabem no dedo.
- Tabela larga vira lista de cartões no celular.
- [ ] Revisar no celular as telas que já existem para o síndico e a equipe, e listar as que quebram.

## Resumo

| Marco | O que entrega | Depende de |
|---|---|---|
| Semana de 14 a 18/12 | Importar o extrato, resumo com anormalidades, importar unidades e pessoas, e produção no Azure e na Meta | Cadastro e aprovações na Meta |
| 1. Segundo prédio sem dor | Cadastrar um prédio novo em minutos, com segurança | Nada |
| 2. Custo da IA sob controle | Responder dúvida sem gastar a mensalidade | Nada; pode andar junto com o marco 1 |
| 3. O que faz o síndico escolher o nosso | Contas sem digitar com busca de anomalias, painel financeiro, alertas de nota e de vencimento, urgência, relatório com a marca, assembleia | Marco 1 |
| 4. Depois da validação | Avisos pelo WhatsApp para os clientes, hospedagem no Brasil e contratos | Primeiros síndicos usando e aprovando |
| 5. Vender sem o dono no meio | Cobrança automática e cadastro pelo próprio cliente | Marco 4 |

## Semana de 14 a 18/12/2026: antes da apresentação à administradora

Decidido pelo dono do projeto em 10/12/2026: estes itens passam na frente dos marcos, porque são o que se mostra na apresentação. Eles saem dos marcos 1, 3 e 4, onde ficou só a referência.

- [x] Importar o extrato da administradora (o Excel do painel e o balancete em PDF) e virar entradas e saídas do mês, com a equipe conferindo antes de gravar.
- [x] Resumo do extrato com apontamento de anormalidades: o mês em poucas linhas e a lista do que foge do normal: pagamento em dobro, peça cobrada dentro de nota de manutenção, despesa acima da média dos meses anteriores e despesa fora do mês de competência. A equipe decide o que fazer com cada apontamento.
- [x] Importar unidades e pessoas de uma planilha ou PDF, com a IA extraindo as linhas e a equipe conferindo antes de gravar.
- [x] Produção no Azure: API, site, banco e arquivos, com domínio, HTTPS e cópia de segurança ligada. Ficou na região West US 3, porque a assinatura não tem cota em Brazil South (ver [deploy-azure.md](deploy-azure.md)); a mudança para o Brasil ficou no marco 4.
- [ ] WhatsApp ligado na Meta em produção: número do prédio, endereço de recebimento apontando para o Azure e os modelos de mensagem enviados para aprovação. Vem do marco 4. A verificação da empresa e a aprovação dos modelos dependem da Meta e podem levar dias; começar por aqui.

**Pronto quando:** o extrato real de um mês do prédio piloto entra pelo arquivo, sem digitação, e a tela mostra o resumo com pelo menos o lançamento duplicado de energia apontado; as 132 unidades do residencial entram pela planilha; e um celular cadastrado conversa com o prédio pelo número de produção, com o sistema rodando no Azure.

## Marco 1: segundo prédio sem dor

Hoje o dono do projeto cria o prédio e dá o acesso ao síndico. Isso continua assim neste marco. O que falta é o cadastro não depender de digitação e o sistema aguentar mais de um cliente com segurança.

- Importar unidades e pessoas: está na semana de 14 a 18/12, acima.
- [x] Corrigir cadastro: editar e apagar unidade, remover pessoa, trocar papel e e-mail.
- [x] Uma pessoa ligada a várias unidades, com o papel de operador de temporada (`ResidentKind.Operator`): no piloto, um operador cuida de 7 apartamentos e pode passar de 30 dos 132. *(conversa com o síndico)*
- [x] Criar o prédio e dar o acesso de síndico em um passo só, pela tela do administrador.
- [x] Varredura automática de isolamento entre prédios: um teste que tenta ler dados de outro prédio em cada rota (`tests/Sindico.IntegrationTests/TenantIsolation`).
- [x] Freio de tentativas no login: limite por e-mail e por endereço no pedido de código, e por endereço na digitação do código, na entrada pelo Google, na renovação do aparelho lembrado e no webhook da Meta.
- [ ] Cópia de segurança do banco e dos arquivos, com uma restauração testada. As cópias do Azure SQL e dos arquivos estão ligadas; falta rodar a restauração (`deploy/azure/restore-test.ps1`).

**Pronto quando:** um prédio de 60 unidades sai da planilha do síndico e fica pronto para uso em menos de 30 minutos, e a varredura de isolamento roda a cada mudança no código.

## Marco 2: custo da IA sob controle

A pergunta sobre documento manda a biblioteca inteira do prédio ao modelo. A estimativa de 09/12/2026 é de cerca de R$ 0,60 por dúvida respondida, o que consome o preço proposto de R$ 6 por apartamento. O modelo que responde continua sendo o Sonnet, porque o Haiku responde pior; o que muda é quanto se manda e quantas vezes.

- [x] Medir o custo real por dúvida no piloto, antes e depois de cada mudança.
- [ ] Fechar o custo de IA e servidor por unidade, por mês, para o residencial do piloto, de 132 unidades, e para a torre comercial de 206. É o número que falta para a proposta à administradora. *(conversa com o síndico)*
- [ ] Guardar a resposta: pergunta já respondida vira informação do prédio e a próxima igual sai do banco, sem modelo.
- [ ] Escolher antes de ler: o Haiku aponta quais documentos importam e o Sonnet lê só esses.
- [x] Cache da biblioteca com duração de uma hora em vez de minutos.
- [ ] Cache separado para os documentos e para o que a equipe cadastra: mudar uma área ou uma informação deixa de regravar os documentos (num prédio grande, R$ 1,26 em vez de R$ 0,04 na dúvida seguinte). **Código pronto; falta ir ao ar.**
- [ ] Teto de gasto por prédio no mês, com aviso ao administrador.

**Pronto quando:** o custo de IA de um prédio fica abaixo de 10% da mensalidade dele, medido em um mês de uso real. O número de 10% é proposta; confirmar quando houver medição.

## Marco 3: o que faz o síndico escolher o nosso

No painel da administradora que vimos, só estava em uso o que era alimentado sem digitação. O resto estava vazio. Este marco tira a digitação das contas e entrega o que o síndico mostra ao prédio.

- Importar o extrato e resumo com anormalidades: estão na semana de 14 a 18/12, acima. *(conversa com o síndico)*
- [x] Painel financeiro: saldo, inadimplência e fundos (reserva e eventos), como o extrato da administradora informa; o sistema não calcula saldo nem cobra. *(conversa com o síndico)*
- [ ] Competência: cada despesa fica no mês a que pertence, mesmo que a nota chegue depois, e o sistema avisa quando alguém tenta lançar no mês seguinte. **Feito em parte:** o lançamento importado traz a competência do extrato e a despesa fora do mês vira apontamento; o lançamento digitado ainda não tem competência. *(conversa com o síndico)*
- [ ] Alerta ao fornecedor mensal para emitir a nota, um dia antes do vencimento. Sai por e-mail até o marco 4. *(conversa com o síndico)*
- [ ] Pedido de compra com nota fiscal e autorização do síndico. As contas já têm comprovante e três orçamentos; conferir o que falta para virar um passo a passo com aprovação. *(conversa com o síndico)*
- [x] Primeiros passos do prédio: no Início, a equipe responde o que o prédio tem, e o que a lei e as normas pedem dele entra sozinho na agenda. Prédio que já existe também vê esse passo uma vez. *(pedido do Felipe, 22/12/2026)*
- [x] Antecedência própria em cada obrigação: cada uma tem a sua (0 a 180 dias, 30 quando não informada), e o catálogo já traz a da norma, como os 60 dias do protocolo de renovação do APPCI. A equipe e o síndico recebem por e-mail o aviso no dia da antecedência e no dia do vencimento, às 8h. **Pendente:** em produção esse e-mail também não sai enquanto o Resend não for ligado (ver o chamado urgente). *(conversa com o síndico)*
- [ ] Boas-vindas a inquilino e a hóspede de temporada novos, com o resumo das normas do prédio. Pelo WhatsApp só no marco 4; antes disso, por e-mail ou na primeira mensagem que a pessoa mandar. *(conversa com o síndico)*
- [ ] Lembrete das regras a cada 3 a 6 meses, como aviso programado. *(conversa com o síndico)*
- [ ] Chamado urgente: a mensagem marcada como emergência abre o chamado como urgente e avisa por e-mail, na hora, a equipe e o síndico daquele prédio; a equipe marca e desmarca no site, e o chamado urgente vem primeiro na lista e no Início. **Pendente:** em produção o e-mail não sai, enquanto o Resend não for ligado (até lá a API usa `MissingEmailSender`; ver [deploy-azure.md](deploy-azure.md)); o mesmo vale para os avisos de prazo das obrigações. O resto está no ar. Também falta o aviso por SMS, até escolher o serviço (ver decisões em aberto). Aviso por WhatsApp entra no marco 4, porque mensagem que o sistema inicia precisa de modelo aprovado pela Meta.
- [x] Relatório do mês com a marca do cliente (nome e logotipo do síndico ou da administradora).
- [ ] Apoio à assembleia, ordinária (AGO) e extraordinária (AGE): pauta, edital de convocação, lista de presença e ata a partir da gravação ou das anotações.
- [ ] Conversa do morador completa: consultar as contas da parte dele, responder a pesquisa e mandar áudio.

**Pronto quando:** um síndico fecha o mês de um prédio (contas, relatório e convocação de assembleia) sem digitar lançamento por lançamento.

## Marco 4: depois da validação

Só começa quando os primeiros síndicos estiverem usando e disserem que pagariam.

- WhatsApp ligado na Meta e produção no Azure: estão na semana de 14 a 18/12, acima. Aqui fica repetir a ligação para cada prédio de cliente novo.
- [ ] Aviso de urgência e avisos do prédio saindo pelo WhatsApp.
- [ ] Hospedagem no Brasil: levar o Azure de West US 3 para Brazil South, para os dados dos moradores ficarem no Brasil, quando a assinatura tiver cota lá.
- [ ] Contrato de assinatura e de tratamento de dados, revisados por advogado.

**Pronto quando:** três síndicos de fora do círculo próximo usam o sistema com moradores reais pelo WhatsApp.

## Marco 5: vender sem o dono no meio

- [ ] Conta do cliente com a carteira dele: o síndico vê só os prédios dele e cria um prédio novo sozinho.
- [ ] Cobrança automática da assinatura, por prédio.
- [x] Enquete para os moradores: a equipe abre e encerra no site, quem pode votar é avisado pelo WhatsApp, e o morador vota no site e pelo WhatsApp.

**Pronto quando:** um síndico se cadastra, cria um prédio e paga a primeira mensalidade sem ninguém da equipe intervir.

## O que fica de fora

Boleto e cobrança de condomínio, portaria, encomendas, leitura de gás e água e cadastro de veículos e pets. É onde os concorrentes grandes já estão, a preço muito baixo, e onde os módulos estavam vazios no painel que vimos (ver [concorrentes.md](concorrentes.md)). O sistema continua sem movimentar dinheiro.

Pedido na conversa com o síndico e fora por enquanto: controle de acesso para os operadores de temporada (limpeza, vistoria, entrada e saída de hóspede), fechaduras, câmeras, portaria virtual e armário de encomendas. No piloto, os equipamentos são da empresa de portaria, em contrato de dois anos com multa. Ver a decisão em aberto abaixo.

O servidor MCP para o síndico operar o prédio por conversa segue como fase 2, sem data.

## Decisões que ainda travam itens

- Preço: há dois números que não fecham. A hipótese deste roadmap é R$ 6 por apartamento por mês, o que dá R$ 792 para o residencial do piloto, de 132 unidades (sem contar o comercial e a garagem). Na conversa com o síndico o valor falado foi de R$ 1.700 a R$ 1.800 por mês "para o prédio", cerca de R$ 13 por unidade se for só o residencial; não ficou claro se o valor cobre também as outras partes. Decidir qual vai na proposta à administradora, depois de fechar o custo por unidade (marco 2).
- Piloto de três meses com o síndico do prédio, que cuida de cerca de 40 condomínios: combinar o que ele usa, o que mede e o que conta como aprovado. É o que abre o marco 4.
- Integração de acesso (fechaduras e portaria) para operadores de temporada: fica de fora ou entra como marco próprio. Depende de quem é dono do equipamento em cada prédio.
- Qual serviço de SMS usar para o aviso de urgência.
- As decisões em aberto de [arquitetura.md](arquitetura.md) continuam valendo.
