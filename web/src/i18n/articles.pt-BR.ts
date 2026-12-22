import type { ArticleId } from '../landing/pages'

/**
 * The articles of the public pages, which answer a question people search for.
 * @remarks
 * Written straight in Portuguese, unlike the rest of the site: they are long texts about Brazilian and local law, with
 * no English version to translate from. The texts take two marks, `**bold**` and `[text](address)`, which the page and
 * llms.txt both read.
 */

/** A piece of a part of an article: a paragraph, a list or a table, whose first column names the row. */
export type ArticleBlock = string | { list: string[] } | { caption: string; columns: string[]; rows: string[][] }

/** A part of an article, with the name its address takes after the `#`. */
export type ArticlePart = { id: string; title: string; blocks: ArticleBlock[] }

/** Where a fact of the article comes from; without an address when the text is only sold or was only printed. */
export type ArticleSource = { name: string; url?: string }

export type ArticleText = {
  /** The title of the tab and of the search result, up to some 60 characters. */
  title: string
  /** What the search result shows under the title, up to some 155 characters. */
  snippet: string
  heading: string
  /** How other pages call the article in a link. */
  label: string
  /** The first paragraph, which answers the question by itself. */
  answer: string
  sections: ArticlePart[]
  sources: ArticleSource[]
  /** The day someone last checked the sources, written by hand (YYYY-MM-DD). */
  checkedOn: string
}

const civilCode = 'https://www.planalto.gov.br/ccivil_03/leis/2002/l10406compilada.htm'
const condoLaw = 'https://www.planalto.gov.br/ccivil_03/leis/l4591.htm'
const socialSecurityLaw = 'https://www.planalto.gov.br/ccivil_03/leis/l8212cons.htm'
const managerPay = 'https://www.sindiconet.com.br/informese/remuneracao-do-sindico-profissional-administracao-sindico-profissional'
const condoCensus = 'https://diariodocomercio.com.br/opiniao/artigo/censo-condominial-baixo-salario-sindico-virou-problema/'
const firePermitTerm = 'https://www.legisweb.com.br/legislacao/?id=328992'
const fireDecree = 'https://bombeiros.rs.gov.br/upload/arquivos/202412/30142855-decreto-n-51-803-2014-atualizado-ate-o-decreto-n-57-967-2024.pdf'
const fireDeadlines = 'https://www.normasbrasil.com.br/norma/lei-complementar-16280-2025-rs_477130.html'
const fireServices = 'https://www.bombeiros.rs.gov.br/upload/arquivos/202504/10155337-carta-de-servicos-ao-usuario-2025.pdf'
const buildingInspection = 'https://www.legisweb.com.br/legislacao/?id=334670'
const inspectionNotice = 'https://prefeitura.poa.br/node/4254'
const elevatorLaw = 'https://www.legisweb.com.br/legislacao/?id=315749'
const waterTank = 'https://www.legisweb.com.br/legislacao/?id=277826'
const extinguishers = 'https://www.normasbrasil.com.br/norma/portaria-58-2022_479109.html'
const workSafety = 'https://cbic.org.br/relacoestrabalhistas/nr-01-nova-redacao-altera-criterios-para-avaliacao-de-riscos-ocupacionais/'
const renovationStandard = 'https://www.sindiconet.com.br/informese/abnt-nbr-16280-em-condominios-manutencao-abnt-16280'
const renovationUpdate = 'https://www.sindiconet.com.br/informese/atualizacao-da-nbr-16280-manutencao-abnt-16280'
const renovationSlides = 'https://biblioteca.ibape-nacional.com.br/wp-content/uploads/2014/10/normas-de-reforma-vera-shebalj.pdf'
const worksWithoutLicense = 'https://www.legisweb.com.br/legislacao/?id=445497'
const worksHours = 'https://prefeitura.poa.br/carta-de-servicos/fiscalizacao-poluicao-sonora-por-obras-de-construcao-civil'

export const articleText: Record<ArticleId, ArticleText> = {
  managerCost: {
    title: 'Quanto custa um síndico profissional? O que define o preço',
    snippet: 'De R$ 50 a R$ 100 por unidade ao mês, como referência. Veja exemplos por tamanho de prédio, o que muda o preço e o que pedir na proposta.',
    heading: 'Quanto custa um síndico profissional e o que define o preço',
    label: 'Quanto custa um síndico profissional',
    answer: 'Um síndico profissional custa, como referência, de R$ 50 a R$ 100 por unidade ao mês. Isso dá cerca de R$ 6.000 por mês em um condomínio de 60 unidades e de R$ 10.000 a R$ 12.000 em um de 200. Em prédio de até 20 unidades com funcionários, o piso é de R$ 4.500. Os valores partem da tabela de uma síndica profissional de São Paulo, publicada pelo SíndicoNet, e mudam conforme a estrutura do prédio, as visitas e o que o serviço inclui.',
    sections: [
      {
        id: 'valores', title: 'Os valores publicados e o que eles medem',
        blocks: [
          'O valor por unidade cai conforme o condomínio cresce: perto de R$ 100 nos de complexidade média e de R$ 50 a R$ 60 nos grandes. Os exemplos do começo da página multiplicam esses valores pelo número de unidades. Estas são as fontes, com o cuidado que cada uma pede:',
          {
            caption: 'Valores publicados sobre a remuneração de síndicos',
            columns: ['Fonte', 'O que diz', 'Cuidado ao usar'],
            rows: [
              [`[SíndicoNet](${managerPay})`, 'R$ 50 a R$ 60 por unidade em condomínio grande, cerca de R$ 100 por unidade em complexidade média e piso de R$ 4.500 até 20 unidades, com funcionários e sem área comum.', 'É a tabela de uma única profissional, de São Paulo. A própria matéria não a apresenta como referência de mercado.'],
              [`[Censo Condominial 2025/26, da uCondo](${condoCensus})`, 'Média de R$ 1.520 por mês no Brasil e de R$ 1.286 no Rio Grande do Sul.', 'Não separa síndico morador de profissional e não informa a amostra. Quem publica é sócio da empresa que fez o levantamento.'],
            ],
          },
          'A média da uCondo é bem menor, mas conta juntos o morador que recebe uma ajuda e o profissional contratado. Para orçar um profissional, parta do valor por unidade e confirme com propostas: não existe tabela oficial, e o preço em Porto Alegre pode ser diferente do de São Paulo.',
        ],
      },
      {
        id: 'o-que-pesa', title: 'O que faz o preço subir ou descer',
        blocks: [
          { list: [
            '**Número de unidades e de torres.** Mais unidades somam mais atendimento, embora o valor por unidade costume cair.',
            '**Funcionários e contratos.** Portaria, limpeza e zeladoria próprias pedem mais acompanhamento do que um prédio sem equipe.',
            '**Áreas comuns e equipamentos.** Elevador, piscina, gerador e salão trazem manutenção, regras e prazos.',
            '**Idade e estado do prédio.** Manutenção atrasada e obra grande tomam tempo fora da rotina.',
            '**Inadimplência e conflitos.** Cobrança, processos e assembleias difíceis entram na conta.',
            '**Presença no prédio.** Uma visita por semana e uma visita por mês não têm o mesmo preço.',
          ] },
          `Impostos, deslocamento, seguro de responsabilidade civil e assessoria também fazem parte do custo de quem presta o serviço, segundo o [SíndicoNet](${managerPay}).`,
        ],
      },
      {
        id: 'quem-aprova', title: 'Quem define quanto o síndico recebe',
        blocks: [
          `A assembleia que elege o síndico fixa a remuneração, a não ser que a convenção diga outra coisa ([Lei 4.591/1964, art. 22, § 4º](${condoLaw})). Por isso, comece pela convenção do seu prédio.`,
          `O síndico pode ser alguém de fora do condomínio, e o mandato é de até dois anos, com renovação permitida ([Código Civil, art. 1.347](${civilCode})).`,
        ],
      },
      {
        id: 'encargos', title: 'O que pode vir além do valor mensal',
        blocks: [
          { list: [
            `**INSS, se o síndico for contratado como pessoa física.** Quem recebe pela função é contribuinte individual, e a lei prevê 20% sobre a remuneração a cargo de quem contrata ([Lei 8.212/1991, arts. 12, V, "f", e 22, III](${socialSecurityLaw})).`,
            '**Nota fiscal, se for contratada uma empresa.** Peça ao contador ou à administradora para confirmar se há retenção de imposto.',
            '**Serviços fora da rotina.** Assembleia extra, acompanhamento de obra e deslocamento podem ser cobrados à parte. O contrato precisa dizer.',
          ] },
        ],
      },
      {
        id: 'proposta', title: 'O que pedir na proposta',
        blocks: [
          'Duas propostas só se comparam quando prometem a mesma coisa. Peça por escrito:',
          { list: [
            'quantas visitas por mês e o que é verificado em cada uma;',
            'em quanto tempo os moradores e o conselho recebem resposta;',
            'quantas assembleias e reuniões estão incluídas;',
            'o que fica com o síndico e o que fica com a administradora;',
            'como as despesas são mostradas, com comprovante, e de quanto em quanto tempo;',
            'quem atende em emergência e nas férias do síndico;',
            'se há seguro de responsabilidade civil;',
            'prazo, reajuste e condições para encerrar o contrato.',
          ] },
          'Com isso em mãos, divida o valor mensal pelo número de unidades. O resultado permite comparar propostas do mesmo escopo e explicar o custo na assembleia.',
        ],
      },
      {
        id: 'pampa-devs', title: 'Síndico profissional em Porto Alegre e região',
        blocks: [
          'A Pampa Devs presta esse serviço em Porto Alegre e na região metropolitana. O preço vai em uma proposta, depois de uma conversa sobre o prédio. Veja [como funciona a sindicatura profissional](/sindicatura).',
        ],
      },
    ],
    sources: [
      { name: 'Código Civil (Lei 10.406/2002), art. 1.347', url: civilCode },
      { name: 'Lei 4.591/1964, art. 22', url: condoLaw },
      { name: 'Lei 8.212/1991, arts. 12 e 22', url: socialSecurityLaw },
      { name: 'SíndicoNet: remuneração do síndico profissional', url: managerPay },
      { name: 'Diário do Comércio: Censo Condominial 2025/26, da uCondo', url: condoCensus },
    ],
    checkedOn: '2026-12-22',
  },

  obligations: {
    title: 'Obrigações do condomínio em Porto Alegre: lista e prazos',
    snippet: 'APPCI, inspeção predial, elevador, caixa d’água, seguro e assembleia: o prazo de cada obrigação do condomínio em Porto Alegre, quem faz e a fonte.',
    heading: 'Obrigações do condomínio em Porto Alegre: a lista e os prazos',
    label: 'Obrigações do condomínio em Porto Alegre',
    answer: 'As principais obrigações de um condomínio de apartamentos em Porto Alegre são o alvará dos bombeiros (APPCI), a inspeção predial (LTIP), a manutenção mensal do elevador, a limpeza da caixa d’água, o seguro da edificação e a assembleia anual com a prestação de contas. Cada uma tem prazo e responsável próprios, e cabe ao síndico acompanhar todas.',
    sections: [
      {
        id: 'prazos', title: 'Os prazos em resumo',
        blocks: [
          {
            caption: 'Obrigações do condomínio, com o prazo, quem faz e a fonte',
            columns: ['Obrigação', 'Prazo', 'Quem faz', 'Fonte'],
            rows: [
              ['Alvará dos bombeiros (APPCI)', 'Vale 5 anos nos prédios de apartamentos em geral. A renovação é pedida 2 meses antes.', 'Síndico, com responsável técnico', `[LC estadual 14.376/2013, art. 10](${firePermitTerm})`],
              ['Inspeção predial (LTIP)', 'A cada 5 anos', 'Engenheiro ou arquiteto', `[LC municipal 806/2016](${buildingInspection})`],
              ['Elevador: vistoria e manutenção', 'Todo mês', 'Empresa registrada no CREA', `[Lei municipal 12.002/2016](${elevatorLaw})`],
              ['Limpeza da caixa d’água', 'No mínimo uma vez por ano; o recomendado é a cada 6 meses', 'Empresa licenciada pela vigilância sanitária', `[Portaria SES/RS 1237/2014](${waterTank})`],
              ['Seguro da edificação', 'Sempre em vigor. O primeiro, em até 120 dias do habite-se.', 'Síndico contrata', `[Código Civil, art. 1.346](${civilCode}), e [Lei 4.591/1964, art. 13](${condoLaw})`],
              ['Assembleia com contas e orçamento', 'Uma vez por ano', 'Síndico convoca', `[Código Civil, art. 1.350](${civilCode})`],
              ['Extintores', 'Manutenção a cada 12 meses e revisão total em até 5 anos', 'Empresa registrada no Inmetro', `[Portaria Inmetro 58/2022](${extinguishers})`],
              ['Para-raios (SPDA)', 'Definido pelo responsável técnico, conforme o prédio', 'Engenheiro', 'ABNT NBR 5419'],
              ['Riscos no trabalho (PGR), com funcionários próprios', 'Avaliação revista a cada 2 anos', 'Empresa de segurança do trabalho', `[NR-1](${workSafety})`],
            ],
          },
        ],
      },
      {
        id: 'appci', title: 'APPCI: o AVCB do Rio Grande do Sul',
        blocks: [
          'O que outros estados chamam de AVCB, no Rio Grande do Sul é o **APPCI**, o Alvará de Prevenção e Proteção Contra Incêndios. Ele sai depois que o plano do prédio, o PPCI, é aprovado e o Corpo de Bombeiros faz a vistoria.',
          `O alvará vale 5 anos para a maioria das edificações, o que inclui os prédios de apartamentos. O prazo de 2 anos é para locais de reunião de público com risco médio ou alto e para locais de elevado risco ([LC 14.376/2013, art. 10](${firePermitTerm})). A renovação deve ser pedida com dois meses de antecedência ([Carta de Serviços do Corpo de Bombeiros](${fireServices})), e o alvará fica exposto em local visível.`,
          `**Se o prédio é antigo e ainda não tem alvará**, o PPCI tinha de ser protocolado até 27 de dezembro de 2025, e o APPCI precisa sair até **27 de dezembro de 2027** ([Decreto 51.803/2014](${fireDecree})). A lei permite que um decreto estenda esses prazos uma única vez ([LC 16.280/2025](${fireDeadlines})). Confira a data em vigor com o responsável técnico.`,
        ],
      },
      {
        id: 'inspecao-predial', title: 'Inspeção predial (LTIP)',
        blocks: [
          `O Laudo Técnico de Inspeção Predial é assinado por engenheiro ou arquiteto, com ART ou RRT, e entregue à Prefeitura. A renovação é a cada 5 anos, e as recomendações do laudo devem ser executadas em 180 dias, prazo que o responsável técnico pode ajustar com justificativa ([LC 806/2016](${buildingInspection})).`,
          `A [Prefeitura orienta](${inspectionNotice}) que o laudo é exigido de prédios com mais de cinco anos de Carta de Habitação. Ficam dispensados os prédios residenciais de até dois pavimentos que tenham recuo de jardim de pelo menos 4 metros e nenhum muro de contenção acima de 2 metros. A falta do laudo gera multa calculada por metro quadrado construído.`,
        ],
      },
      {
        id: 'elevador', title: 'Elevador',
        blocks: [
          `Em Porto Alegre, a vistoria e a manutenção preventiva são **mensais**, por empresa registrada no CREA. Todo mês a empresa entrega um documento assinado com a data da última vistoria e o que foi feito, e o responsável assina a ciência. A data também fica à vista de quem usa o elevador ([Lei 12.002/2016, arts. 6º e 17](${elevatorLaw})).`,
          'A lei trata o síndico como um dos possíveis responsáveis pelo equipamento: ele escolhe a empresa, autoriza os serviços e interdita o elevador na hora se houver acidente. Guarde os documentos mensais.',
        ],
      },
      {
        id: 'caixa-dagua', title: 'Caixa d’água',
        blocks: [
          `A limpeza e a desinfecção são feitas no mínimo uma vez por ano, e a recomendação é repetir a cada seis meses. Só empresa licenciada pela vigilância sanitária do município pode fazer, e o certificado fica em local visível aos condôminos ([Portaria SES/RS 1237/2014](${waterTank})).`,
        ],
      },
      {
        id: 'seguro-e-assembleia', title: 'Seguro e assembleia anual',
        blocks: [
          `O seguro contra incêndio e destruição de toda a edificação é obrigatório, e contratá-lo é dever do síndico ([Código Civil, arts. 1.346 e 1.348, IX](${civilCode})). A lei não fixa a duração da apólice: o que não pode é haver um período sem cobertura.`,
          `Uma vez por ano, o síndico convoca a assembleia para aprovar o orçamento, as contribuições e a prestação de contas. Se ele não convocar, um quarto dos condôminos pode fazê-lo ([Código Civil, art. 1.350](${civilCode})).`,
        ],
      },
      {
        id: 'extintores-e-para-raios', title: 'Extintores e para-raios',
        blocks: [
          `Extintor passa por manutenção a cada 12 meses e por revisão total, com teste do cilindro, em até 5 anos ([Portaria Inmetro 58/2022](${extinguishers})). O prazo pode ser menor se a inspeção apontar problema.`,
          'Para o para-raios, a referência é a norma ABNT NBR 5419. As fontes públicas divergem sobre o intervalo entre as inspeções, então siga o que o responsável técnico registrar no laudo do seu prédio.',
        ],
      },
      {
        id: 'funcionarios', title: 'Se o condomínio tem funcionários próprios',
        blocks: [
          `Condomínio com empregados também cuida da segurança e da saúde no trabalho. A avaliação de riscos é revista a cada dois anos ou quando algo muda ([NR-1, segundo a CBIC](${workSafety})). Uma empresa de segurança do trabalho confirma quais programas e exames valem para a sua equipe.`,
        ],
      },
      {
        id: 'lei-ou-norma', title: 'O que é lei, o que é norma e o que muda em outra cidade',
        blocks: [
          { list: [
            '**Vale em todo o Brasil:** seguro, assembleia anual, extintores e regras de trabalho.',
            '**Vale no Rio Grande do Sul:** APPCI e limpeza da caixa d’água. Em outros estados, o alvará dos bombeiros tem outro nome e outro prazo.',
            '**Vale em Porto Alegre:** LTIP e a lei dos elevadores. Canoas, Gravataí e as demais cidades da região têm regras próprias, que é preciso consultar na prefeitura.',
            '**Norma técnica (ABNT):** não é lei, mas é a referência que o responsável técnico segue.',
            '**Convenção do prédio:** pode criar obrigações a mais.',
          ] },
        ],
      },
      {
        id: 'como-acompanhar', title: 'Como não perder um prazo',
        blocks: [
          'Mantenha uma lista única com o vencimento, o responsável e o comprovante de cada item, e avise com antecedência quem precisa agir. A Gestão Inteligente faz isso em um painel, com o que venceu em vermelho: veja [a ferramenta para condomínios](/para-condominios).',
          'Se o prédio prefere que alguém cuide disso, a Pampa Devs também oferece [sindicatura profissional em Porto Alegre e região](/sindicatura).',
        ],
      },
    ],
    sources: [
      { name: 'LC estadual 14.376/2013, art. 10, na redação da LC 14.924/2016 (APPCI)', url: firePermitTerm },
      { name: 'Decreto estadual 51.803/2014, atualizado até o Decreto 57.967/2024', url: fireDecree },
      { name: 'LC estadual 16.280/2025 (prazos dos prédios existentes)', url: fireDeadlines },
      { name: 'Corpo de Bombeiros Militar do RS: Carta de Serviços 2025', url: fireServices },
      { name: 'LC municipal 806/2016 (inspeção predial em Porto Alegre)', url: buildingInspection },
      { name: 'Prefeitura de Porto Alegre: obrigatoriedade do laudo predial', url: inspectionNotice },
      { name: 'Lei municipal 12.002/2016 (elevadores em Porto Alegre)', url: elevatorLaw },
      { name: 'Portaria SES/RS 1237/2014 (reservatórios de água)', url: waterTank },
      { name: 'Código Civil (Lei 10.406/2002), arts. 1.346, 1.348 e 1.350', url: civilCode },
      { name: 'Lei 4.591/1964, art. 13', url: condoLaw },
      { name: 'Portaria Inmetro 58/2022 (extintores)', url: extinguishers },
      { name: 'CBIC: nova redação da NR-1', url: workSafety },
      { name: 'ABNT NBR 5419 (proteção contra raios), vendida pela ABNT e não consultada na íntegra' },
    ],
    checkedOn: '2026-12-22',
  },

  renovation: {
    title: 'Reforma em apartamento: regras, documentos e horários',
    snippet: 'O que avisar ao síndico, quando a obra pede ART ou RRT, o que vai no plano de reforma e o horário permitido para obra em Porto Alegre.',
    heading: 'Reforma em apartamento: regras, documentos e horários',
    label: 'Regras para reforma em apartamento',
    answer: 'Antes de começar, avise o síndico por escrito. Obra que pode afetar a estrutura ou as instalações do prédio pede um plano de reforma e um engenheiro ou arquiteto responsável, com ART ou RRT; pintura não precisa de autorização. Em Porto Alegre, a Prefeitura permite obra de segunda a sábado, das 7h às 19h, e o regimento do prédio pode ser mais restrito.',
    sections: [
      {
        id: 'o-que-precisa', title: 'O que pede plano e responsável técnico',
        blocks: [
          `A referência é a norma ABNT NBR 16280, sobre reformas em edificações. A pergunta que decide é se a obra pode afetar a segurança do prédio ([SíndicoNet](${renovationStandard})):`,
          {
            caption: 'O que cada tipo de obra costuma pedir',
            columns: ['Obra', 'O que costuma ser pedido'],
            rows: [
              ['Pintura', 'Nada além do respeito ao horário e às regras de circulação do prédio'],
              ['Reparo que devolve o que já existia', 'Aviso ao síndico'],
              ['Troca de piso ou uso de ferramenta pesada, como martelete', 'Plano de reforma, com ART ou RRT'],
              ['Demolir parede, mexer em impermeabilização ou aumentar a carga elétrica', 'Plano de reforma, com ART ou RRT'],
              ['Mudar algo que aparece na fachada', 'Consulta à convenção e à assembleia antes de tudo'],
            ],
          },
          'ART é o registro de responsabilidade do engenheiro, e RRT, o do arquiteto. O documento precisa cobrir a **execução** da obra, não só o projeto. Na dúvida sobre em qual linha a sua obra se encaixa, pergunte a um desses profissionais antes de quebrar.',
        ],
      },
      {
        id: 'plano', title: 'O que vai no plano de reforma',
        blocks: [
          { list: [
            'o que será demolido, trocado ou instalado, e com quais materiais;',
            'as ferramentas de impacto que serão usadas;',
            'o cronograma, com início e fim;',
            'a empresa e as pessoas que vão entrar no prédio;',
            'o destino do entulho;',
            'a ART ou o RRT do responsável técnico.',
          ] },
          'Um papel que diz só "reforma na unidade" não basta: o síndico precisa saber o que vai acontecer.',
        ],
      },
      {
        id: 'morador', title: 'O que cabe ao morador',
        blocks: [
          { list: [
            '**Antes:** entregar o plano e a ART ou o RRT ao síndico, e esperar a liberação da entrada de pessoas e materiais.',
            '**Durante:** seguir o que foi apresentado. Se a obra mudar, pare e apresente a mudança.',
            '**Depois:** avisar que terminou e guardar os documentos, que servem também para quem comprar o apartamento.',
          ] },
          'O dono da unidade responde pela obra e pelo que ela causar, junto com o profissional que assinou.',
        ],
      },
      {
        id: 'sindico', title: 'O que cabe ao síndico',
        blocks: [
          { list: [
            '**Antes:** receber e conferir se a documentação está completa, e avisar os vizinhos.',
            '**Durante:** acompanhar se a obra segue o plano e agir se houver risco.',
            '**Depois:** registrar o fim da obra e arquivar tudo, para passar ao próximo síndico.',
          ] },
          `O síndico não precisa refazer a análise técnica: a responsabilidade é de quem assina a ART ou o RRT ([SíndicoNet](${renovationUpdate})). Se algo parecer errado, ele pode chamar um engenheiro para avaliar.`,
        ],
      },
      {
        id: 'proibir', title: 'O síndico pode barrar uma obra?',
        blocks: [
          `Pode agir quando há risco ou descumprimento de regra. O morador não pode fazer obra que comprometa a segurança do prédio nem mudar a forma ou a cor da fachada e das esquadrias externas. Quem descumpre paga a multa prevista na convenção, de até cinco vezes a contribuição mensal ([Código Civil, art. 1.336](${civilCode})).`,
          'Sem os documentos, o condomínio pode segurar a entrada de materiais e trabalhadores. Se a obra seguir mesmo assim, os caminhos são a Prefeitura e a Justiça.',
        ],
      },
      {
        id: 'horario', title: 'Horário de obra em Porto Alegre',
        blocks: [
          `A Prefeitura só permite obra **de segunda a sábado, das 7h às 19h** ([Carta de Serviços](${worksHours})). A página não fala em feriado, e a denúncia de barulho fora do horário é feita pelo 156.`,
          'Esse é o limite da cidade. O regimento interno costuma ser mais restrito, sobretudo no sábado, e também precisa ser respeitado.',
        ],
      },
      {
        id: 'prefeitura', title: 'Precisa de licença da Prefeitura?',
        blocks: [
          `Em Porto Alegre, a reforma interna que não compromete a estabilidade da estrutura é dispensada de processo na Prefeitura ([Decreto 21.936/2023](${worksWithoutLicense})). A dispensa não vale para prédio tombado ou inventariado nem para obra que mude o número de unidades.`,
          'Dispensa na Prefeitura não é dispensa no condomínio: o aviso, o plano e o responsável técnico continuam necessários.',
        ],
      },
      {
        id: 'o-que-varia', title: 'O que muda de um prédio para outro',
        blocks: [
          { list: [
            '**Convenção e regimento:** horário, uso do elevador, caução, descarte de entulho e fechamento de sacada.',
            '**Cidade:** horário de obra e licença. O que está aqui vale para Porto Alegre.',
            '**Prédio novo:** ainda na garantia, consulte a construtora antes, para não perder a cobertura.',
          ] },
          'Essas perguntas se repetem a cada obra. Na Gestão Inteligente, uma assistente responde pelo WhatsApp com o que está na convenção e no regimento do prédio: veja [a ferramenta para condomínios](/para-condominios).',
        ],
      },
    ],
    sources: [
      { name: 'Código Civil (Lei 10.406/2002), art. 1.336', url: civilCode },
      { name: 'Decreto municipal 21.936/2023 (obras dispensadas de licença em Porto Alegre)', url: worksWithoutLicense },
      { name: 'Prefeitura de Porto Alegre: poluição sonora por obras', url: worksHours },
      { name: 'SíndicoNet: 10 anos da NBR 16280', url: renovationStandard },
      { name: 'SíndicoNet: atualização da NBR 16280', url: renovationUpdate },
      { name: 'IBAPE: apresentação sobre as normas de reforma (2014)', url: renovationSlides },
      { name: 'ABNT NBR 16280 (reforma em edificações), vendida pela ABNT e não consultada na íntegra. O resumo vem das três fontes acima' },
    ],
    checkedOn: '2026-12-22',
  },
}
