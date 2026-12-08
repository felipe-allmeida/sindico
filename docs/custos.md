# Custo de infraestrutura

Estimativa de 07/12/2026. Preço de tabela em dólar vezes hipóteses de uso. Nada foi medido, e não inclui impostos.

A primeira hospedagem não é esta: o painel está no servidor da Hetzner que já existia (ver [deploy-hetzner.md](deploy-hetzner.md)), então a coluna do Azure só vale depois do piloto. As contas da Meta e da Anthropic já estão em uso.

A versão com gráfico e a tabela item por item está na aba "Custo de infraestrutura" do artefato [Mapa de dados públicos: condomínios e síndicos](https://claude.ai/artifact/FF2SS1aNbcSK7ESUop8Knj#infra).

## Total por mês

Câmbio suposto de R$ 5,50 por dólar, não consultado.

| Cenário | Azure | Meta (WhatsApp) | Modelo de IA | Total em dólares | Em reais | Por prédio |
|---|---|---|---|---|---|---|
| 1 prédio | 47 | 10 | 1 | 58 | 317 | 317 |
| 10 prédios | 50 | 156 | 7 | 213 | 1.171 | 117 |
| 50 prédios | 140 | 809 | 34 | 983 | 5.407 | 108 |

- O Azure é quase fixo: a mesma máquina pequena e o mesmo banco atendem de 1 a 10 prédios.
- O WhatsApp é o custo que acompanha o uso. A partir de 10 prédios é a maior parte da conta.
- O modelo de IA pesa pouco com o Claude Haiku 5.5. Com o Claude Sonnet 5.5 a mesma linha fica 20 vezes maior.

## O que entra no Azure

Região Brazil South, para os dados dos moradores ficarem no Brasil.

| Peça | Serviço | Preço lido | Por mês no cenário de 1 a 10 prédios |
|---|---|---|---|
| API e Worker | App Service Linux B1 | US$ 0,02 por hora | US$ 14,60 |
| Banco | PostgreSQL Flexible Server B1ms, 32 GB | US$ 0,035 por hora e US$ 0,2185 por GB | US$ 32,54 |
| Arquivos | Blob Storage, acesso frequente | US$ 0,0326 por GB | Centavos até 50 GB |
| Site | Static Web Apps | Gratuito; US$ 9 no plano pago | 0 |
| Registros | Log Analytics | 5 GB gratuitos; depois US$ 4,60 por GB | 0 |
| E-mail | Communication Services | US$ 0,00025 por e-mail | Até US$ 1 |

No cenário de 50 prédios a API sobe para B2 (US$ 0,041 por hora) e o banco para 2 núcleos. O preço do banco de 2 núcleos não foi lido: usei o dobro do menor.

Os preços vêm da lista pública do Azure (`https://prices.azure.com/api/retail/prices`), lida em 07/12/2026.

## WhatsApp e modelo de IA

- Notificação que o sistema inicia (mensagem de utilidade) para o Brasil: US$ 0,0068, lido na página de preços da Meta, tabela de outubro de 2026.
- Resposta dentro da conversa (mensagem de serviço): a Meta voltou a cobrar em outubro de 2026, com 1.000 gratuitas por número por mês. O preço para o Brasil não foi lido; a conta usa o mesmo da notificação. É o número mais incerto e o que mais pesa.
- Claude Haiku 5.5: US$ 0,10 por milhão de tokens lidos e US$ 0,50 por milhão escritos.

## Hipóteses de uso

Todas supostas, nenhuma medida.

| Hipótese | Valor |
|---|---|
| Unidades por prédio | 100 |
| Pessoas no WhatsApp por prédio | 150 |
| Notificações por pessoa por mês | 6 |
| Respostas na conversa por pessoa por mês | 10 |
| Tokens lidos pelo modelo por mensagem | 3.000. Suposto antes de a assistente responder com os documentos do prédio: uma pergunta respondida assim lê bem mais do que isso, e a linha do modelo de IA precisa ser refeita com uso medido |
| Tokens escritos pelo modelo por mensagem | 300 |
| Arquivos guardados por prédio | 5 GB |

## Fora da conta

- Impostos sobre serviço contratado fora e a diferença de câmbio do cartão.
- Domínio e certificado.
- Taxa de um intermediário de WhatsApp, se a ligação não for direta com a Meta.
- Um segundo ambiente só para testes, que quase dobra a parte do Azure.
- Cópia de segurança em outra região e suporte pago do Azure.
- Créditos gratuitos de início.
- O trabalho de quem opera e desenvolve.
