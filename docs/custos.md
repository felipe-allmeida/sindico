# Custo de infraestrutura

Atualizado em 10/12/2026. O Azure do cenário de 1 prédio é o que está no ar desde esse dia (ver [deploy-azure.md](deploy-azure.md)), a preço de tabela; a fatura ainda não foi vista. WhatsApp, modelo de IA e os cenários de 10 e 50 prédios são preço de tabela em dólar vezes hipóteses de uso. Nada foi medido, e não inclui impostos.

A versão com gráfico e a tabela item por item está na aba "Custo de infraestrutura" do artefato [Mapa de dados públicos: condomínios e síndicos](https://claude.ai/artifact/FF2SS1aNbcSK7ESUop8Knj#infra).

## Total por mês

Câmbio de R$ 5,73 por dólar (PTAX de venda de 10/12/2026). Cada prédio tem 100 unidades e 150 pessoas no WhatsApp.

| Cenário | Azure | Meta (WhatsApp) | Modelo de IA | Total em dólares | Em reais | Por prédio |
|---|---|---|---|---|---|---|
| 1 prédio | 17 | 10 | 43 | 70 | 399 | 399 |
| 10 prédios | 28 | 156 | 427 | 611 | 3.502 | 350 |
| 50 prédios | 70 | 809 | 2.134 | 3.013 | 17.266 | 345 |

- O Azure é a menor parte e quase fixo: a mesma máquina pequena atende de 1 a 10 prédios.
- O modelo de IA é a maior linha. Quase tudo vem do Claude Sonnet 5.5, que responde as perguntas com os documentos do prédio. O número de perguntas por unidade é suposto e é o primeiro a medir no piloto.
- O WhatsApp acompanha o número de pessoas.

Na estimativa de 07/12/2026 o total de 1 prédio era R$ 317: o Azure custava mais (Brazil South com PostgreSQL) e a conta de IA só tinha o Claude Haiku.

## O que entra no Azure

Região West US 3 (Arizona). O plano era Brazil South; [deploy-azure.md](deploy-azure.md) explica por que mudou. Enquanto a região for essa, os dados dos moradores ficam fora do Brasil.

| Peça | Serviço | Preço lido | Por mês com 1 prédio |
|---|---|---|---|
| Site e API | App Service Linux B1, um plano para os dois | US$ 0,017 por hora | US$ 12,41 |
| Banco | Azure SQL Basic, até 2 GB | US$ 0,161 por dia | US$ 4,90 |
| Arquivos | Blob Storage, acesso frequente | US$ 0,0184 por GB | Centavos |
| Registros | Log Analytics | 5 GB gratuitos; depois US$ 2,30 por GB | 0 |

O e-mail sai pelo Resend, quando ligado; confira o plano grátis e os preços no site deles. Não há Static Web Apps: o site roda no mesmo plano da API.

Tamanhos supostos para os cenários maiores, nenhum medido:

| Cenário | Site e API | Banco |
|---|---|---|
| 10 prédios | B1, a mesma máquina | Standard S0 (US$ 0,4839 por dia, US$ 14,72 por mês), porque o Basic para em 2 GB |
| 50 prédios | B2 (US$ 0,034 por hora, US$ 24,82 por mês) | Standard S1 (US$ 0,9677 por dia, US$ 29,43 por mês) |

Os preços vêm da lista pública do Azure (`https://prices.azure.com/api/retail/prices`), lida em 10/12/2026 para West US 3.

## WhatsApp

- Notificação que o sistema inicia (mensagem de utilidade) para o Brasil: US$ 0,0068, lido na página de preços da Meta em 07/12/2026, tabela de outubro de 2026.
- Resposta dentro da conversa (mensagem de serviço): a Meta voltou a cobrar em outubro de 2026, com 1.000 gratuitas por número por mês. O preço para o Brasil não foi lido; a conta usa o mesmo da notificação.

## Modelo de IA

O código usa dois modelos (`Anthropic` em `appsettings.json`):

| Uso | Modelo | Preço por milhão de tokens | Custo por vez, com as hipóteses abaixo |
|---|---|---|---|
| Ler e classificar cada mensagem do morador | Claude Haiku 5.5 | US$ 0,10 lidos e US$ 0,50 escritos, tabela da Anthropic de novembro de 2026 | US$ 0,00045 por mensagem |
| Responder pergunta com os documentos do prédio | Claude Sonnet 5.5 | US$ 2 lidos e US$ 10 escritos. Não relido: é 20 vezes o Haiku, como anotado em 07/12/2026 | US$ 0,105 por pergunta, perto de R$ 0,60 |
| Transcrever documento escaneado e ler planilha de unidades | Claude Sonnet 5.5 | O mesmo | Fora da conta: roda uma vez por arquivo |

## Hipóteses de uso

Todas supostas, nenhuma medida.

| Hipótese | Valor |
|---|---|
| Unidades por prédio | 100 |
| Pessoas no WhatsApp por prédio | 150 |
| Notificações por pessoa por mês | 6 |
| Respostas na conversa por pessoa por mês | 10 |
| Tokens lidos pelo Claude Haiku por mensagem | 3.000 |
| Tokens escritos pelo Claude Haiku por mensagem | 300 |
| Perguntas respondidas com documentos por unidade por mês | 4. É a hipótese que mais pesa |
| Tokens lidos pelo Claude Sonnet por pergunta | 45.000 |
| Tokens escritos pelo Claude Sonnet por pergunta | 1.500 |
| Arquivos guardados por prédio | 5 GB |

## Fora da conta

- Impostos sobre serviço contratado fora e a diferença de câmbio do cartão.
- Domínio. O certificado é gratuito no Azure.
- Leitura de documento escaneado e de planilha pela IA, feita uma vez por arquivo.
- Mudar para uma região no Brasil, que tem preço de tabela maior.
- Taxa de um intermediário de WhatsApp, se a ligação não for direta com a Meta.
- Um segundo ambiente só para testes, que quase dobra a parte do Azure.
- Cópia de segurança em outra região e suporte pago do Azure.
- Créditos gratuitos de início.
- O trabalho de quem opera e desenvolve.
