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
const dismissalRuling = 'https://www.stj.jus.br/sites/portalp/Paginas/Comunicacao/Noticias-antigas/2015/2015-03-05_08-00_Voto-da-maioria-presente-a-assembleia-basta-para-destituir-sindico-de-condominio.aspx'
const dismissalSteps = 'https://www.sindiconet.com.br/informese/destituicao-de-sindico-eou-corpo-diretivo-do-condominio-administracao-eleicoes-para-sindico'
const managerSurvey = 'https://www.sindiconet.com.br/informese/quase-a-metade-dos-sindicos-brasileiros-ja-sao-profissionais-noticias-administracao'
const managerComparison = 'https://www.sindiconet.com.br/informese/sindico-profissional-ou-morador-para-moradores-vida-em-condominio'
const onlineAssembly = 'https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2022/lei/l14309.htm'
const accountsRuling = 'https://www.lex.com.br/condomino-nao-tem-legitimidade-para-individualmente-ajuizar-acao-de-exigir-contas-contra-administrador-do-condominio/'
const defenceRuling = 'https://portaldori.com.br/2015/11/05/stj-direito-civil-aplicacao-de-multa-a-condomino-antissocial-a-sancao-prevista-para-o-comportamento-antissocial-reiterado-de-condomino-art-1-337-paragrafo-unico-do-cc-nao-pode-ser-aplicada-sem/'
const noiseService = 'https://prefeitura.poa.br/carta-de-servicos/fiscalizacao-poluicao-sonora'
const quietLaw = 'https://www.planalto.gov.br/ccivil_03/decreto-lei/del3688.htm'

/** The page that lists the articles: its texts and the subjects, in the order they appear. */
export const articleListText: {
  title: string
  snippet: string
  heading: string
  lead: string
  subjects: { title: string; articles: ArticleId[] }[]
} = {
  title: 'Artigos sobre condomínio: síndico, assembleia e regras',
  snippet: 'Respostas diretas sobre síndico, assembleia, contas, obrigações, reforma e barulho em condomínio, com prazos, valores e as leis que valem em Porto Alegre.',
  heading: 'Artigos sobre condomínio',
  lead: 'Respostas diretas para as dúvidas de quem mora, cuida ou administra um prédio, com a lei e a fonte de cada uma.',
  subjects: [
    { title: 'Síndico', articles: ['managerCost', 'replaceManager', 'managerKind'] },
    { title: 'Assembleia e contas', articles: ['assembly', 'accounts'] },
    { title: 'Regras e prazos do prédio', articles: ['obligations', 'renovation', 'noiseFine'] },
  ],
}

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

  replaceManager: {
    title: 'Como trocar de síndico: destituição, votos e passo a passo',
    snippet: 'Um quarto dos condôminos convoca a assembleia e a maioria dos presentes decide. Veja o passo a passo para trocar de síndico e o que preparar antes.',
    heading: 'Como trocar de síndico: destituição, votos e passo a passo',
    label: 'Como trocar de síndico',
    answer: 'Para trocar de síndico antes do fim do mandato, um quarto dos condôminos convoca uma assembleia só para isso, e a maioria dos presentes aprova a destituição, segundo o STJ. É preciso apontar um motivo: irregularidade, falta de prestação de contas ou má administração. No fim do mandato é mais simples: basta eleger outra pessoa na assembleia.',
    sections: [
      {
        id: 'caminhos', title: 'Os três caminhos para trocar',
        blocks: [
          {
            caption: 'Formas de trocar de síndico e quando usar cada uma',
            columns: ['Caminho', 'Quando usar', 'O que é preciso'],
            rows: [
              ['Eleger outro no fim do mandato', 'Quando faltam poucos meses', 'Ter candidato ou proposta pronta para a assembleia'],
              ['Pedir a renúncia', 'Quando há conversa possível', 'Carta de renúncia e assembleia para eleger o substituto'],
              ['Destituir', 'Quando há motivo e não dá para esperar', 'Convocação por um quarto dos condôminos, motivo com provas e votação'],
            ],
          },
          `O mandato é de até dois anos ([Código Civil, art. 1.347](${civilCode})). Confira na ata da eleição quando o atual termina antes de escolher o caminho.`,
        ],
      },
      {
        id: 'motivos', title: 'O que justifica a destituição',
        blocks: [
          `A lei prevê três motivos ([Código Civil, art. 1.349](${civilCode})):`,
          { list: [
            '**praticar irregularidades**, como gastar fora do que a assembleia aprovou;',
            '**não prestar contas**, o que é obrigação anual;',
            '**não administrar bem o condomínio**, como deixar vencer o seguro ou o alvará dos bombeiros.',
          ] },
          'Reúna provas antes: atas, balancetes, contratos, e-mails sem resposta, fotos. Acusação sem prova pode virar processo contra quem acusou.',
        ],
      },
      {
        id: 'passo-a-passo', title: 'Passo a passo da destituição',
        blocks: [
          { list: [
            '**1. Leia a convenção.** Veja o prazo de convocação, quem pode votar e se há regra própria para destituir.',
            `**2. Junte as assinaturas.** O síndico ou um quarto dos condôminos pode convocar a assembleia extraordinária ([Código Civil, art. 1.355](${civilCode})).`,
            '**3. Escreva a pauta com clareza.** Ela precisa dizer que a assembleia vai decidir a destituição e eleger o novo síndico. Sem a eleição na pauta, o prédio pode ficar sem síndico definido.',
            `**4. Convoque todos.** A assembleia não pode decidir se algum condômino não foi convocado ([Código Civil, art. 1.354](${civilCode})). Guarde o comprovante de envio.`,
            '**5. Dê espaço para a defesa.** O síndico ouve os motivos e responde antes da votação.',
            '**6. Vote e registre.** A ata traz os motivos, os votos e o nome de quem foi eleito.',
            '**7. Faça a passagem.** Registre a ata e atualize o banco, a administradora e o cadastro do condomínio na Receita Federal.',
          ] },
        ],
      },
      {
        id: 'votos', title: 'Quantos votos são necessários',
        blocks: [
          `O Código Civil fala em "maioria absoluta de seus membros". O STJ decidiu que isso significa a maioria dos **presentes** na assembleia, e não de todas as unidades ([REsp 1.266.016](${dismissalRuling})).`,
          'A convenção pode trazer outra regra, e há advogados que discordam dessa leitura. Se a votação tende a ser apertada, consulte um advogado antes de convocar, para o resultado não ser anulado depois.',
        ],
      },
      {
        id: 'passagem', title: 'O que o síndico que sai precisa entregar',
        blocks: [
          { list: [
            'atas, convenção, regimento e lista de condôminos;',
            'contratos em vigor e contatos dos fornecedores;',
            'extratos, balancetes e comprovantes;',
            'alvará dos bombeiros, laudos, apólice de seguro e documentos do elevador;',
            'documentos dos funcionários;',
            'chaves, senhas e acessos ao banco.',
          ] },
          `Se ele se recusar, o caminho é uma notificação extrajudicial e, depois, a Justiça ([SíndicoNet](${dismissalSteps})). Confira também os prazos que estão vencendo: veja a [lista de obrigações do condomínio](/artigos/obrigacoes-do-condominio-porto-alegre).`,
        ],
      },
      {
        id: 'sindico-contratado', title: 'Se o síndico atual é profissional',
        blocks: [
          'Além da assembleia, há um contrato. Veja o prazo de aviso, que costuma ser de 30 dias, e se há multa por encerrar antes. Muitas vezes a troca é combinada: o síndico renuncia, cumpre o aviso e a assembleia elege o substituto.',
        ],
      },
      {
        id: 'substituto', title: 'Escolha o substituto antes da assembleia',
        blocks: [
          'A troca emperra quando ninguém quer assumir. Leve pelo menos um nome ou uma proposta pronta. Veja [quanto custa um síndico profissional](/artigos/quanto-custa-sindico-profissional) e como comparar propostas.',
          'A Pampa Devs assume a sindicatura de prédios em Porto Alegre e na região metropolitana, inclusive no meio do mandato. Veja [como funciona a sindicatura profissional](/sindicatura).',
        ],
      },
    ],
    sources: [
      { name: 'Código Civil (Lei 10.406/2002), arts. 1.347, 1.349, 1.354 e 1.355', url: civilCode },
      { name: 'STJ: voto da maioria presente à assembleia basta para destituir síndico (REsp 1.266.016)', url: dismissalRuling },
      { name: 'SíndicoNet: destituição de síndico', url: dismissalSteps },
    ],
    checkedOn: '2026-12-22',
  },

  managerKind: {
    title: 'Síndico morador ou profissional: qual vale a pena?',
    snippet: 'Morador custa menos e basta em prédio pequeno e tranquilo. Profissional compensa com funcionários, obras ou conflito. Compare custo, tempo e risco.',
    heading: 'Síndico morador ou profissional: qual vale a pena para o seu prédio',
    label: 'Síndico morador ou profissional',
    answer: 'O síndico morador vale a pena em prédio pequeno, sem funcionários e com alguém disposto e com tempo: custa menos e conhece o dia a dia. O profissional compensa quando há funcionários, muitas áreas comuns, obra, manutenção atrasada, conflito entre vizinhos ou quando ninguém quer o cargo. A responsabilidade perante a lei é a mesma nos dois casos.',
    sections: [
      {
        id: 'comparacao', title: 'A comparação lado a lado',
        blocks: [
          {
            caption: 'Síndico morador e síndico profissional comparados',
            columns: ['O que comparar', 'Síndico morador', 'Síndico profissional'],
            rows: [
              ['Custo', 'Menor. Costuma ser a isenção da cota ou uma ajuda mensal.', 'Maior, definido em contrato.'],
              ['Presença', 'Mora no prédio e é fácil de achar.', 'Visita nos dias combinados e atende à distância.'],
              ['Tempo', 'Divide com o trabalho e a família.', 'É a profissão dele, dividida entre os prédios que atende.'],
              ['Conhecimento', 'Depende da pessoa.', 'Traz experiência de outros prédios.'],
              ['Conflitos', 'É vizinho de quem precisa multar.', 'Tem mais distância para mediar e cobrar.'],
              ['Continuidade', 'Depende de alguém querer o cargo.', 'Depende do contrato, que pode ser trocado.'],
            ],
          },
          `A comparação reúne pontos levantados pelo [SíndicoNet](${managerComparison}) e a nossa leitura.`,
        ],
      },
      {
        id: 'quando-morador', title: 'Quando o síndico morador é a melhor escolha',
        blocks: [
          { list: [
            'o prédio é pequeno e tem poucos contratos;',
            'há um morador com tempo, vontade e confiança dos vizinhos;',
            'as contas e a manutenção estão em dia;',
            'uma administradora já cuida de boletos, folha e contabilidade.',
          ] },
        ],
      },
      {
        id: 'quando-profissional', title: 'Quando o profissional compensa',
        blocks: [
          { list: [
            'ninguém se candidata, ou o mesmo morador está no cargo por falta de opção;',
            'há funcionários próprios, elevadores, piscina ou várias torres;',
            'vem uma obra grande, ou a manutenção está atrasada;',
            'multas e cobranças viraram briga entre vizinhos;',
            'os moradores não sabem para onde vai o dinheiro.',
          ] },
          'Dois ou mais desses sinais já justificam pedir propostas.',
        ],
      },
      {
        id: 'tempo', title: 'Quanto tempo o cargo toma',
        blocks: [
          `O síndico que não é profissional dedica cerca de **19 horas por semana** à função, segundo pesquisa do Datafolha para o Grupo Superlógica com 350 entrevistados, publicada em dezembro de 2025. O profissional dedica cerca de 32 horas, divididas entre oito condomínios em média. Na mesma pesquisa, 46% dos síndicos já são profissionais ([SíndicoNet](${managerSurvey})).`,
          'Antes de eleger um morador, pergunte se ele tem essas horas. É a conta que mais se esquece.',
        ],
      },
      {
        id: 'custo', title: 'Quanto muda na conta do condomínio',
        blocks: [
          'Como referência, o profissional custa de R$ 50 a R$ 100 por unidade ao mês, conforme o tamanho e a complexidade do prédio. Veja os exemplos e as fontes em [quanto custa um síndico profissional](/artigos/quanto-custa-sindico-profissional).',
          'Do outro lado, conte o que o prédio perde hoje: multa por prazo vencido, contrato que ninguém renegocia, conserto de emergência que a manutenção evitaria.',
        ],
      },
      {
        id: 'responsabilidade', title: 'O que não muda: a responsabilidade',
        blocks: [
          `Morador ou profissional, o síndico tem os mesmos deveres: representar o condomínio, cuidar das áreas comuns, cobrar, contratar o seguro e prestar contas ([Código Civil, art. 1.348](${civilCode})). A lei permite que ele seja de fora do prédio, com mandato de até dois anos ([art. 1.347](${civilCode})).`,
          'Nos dois casos, quem decide é a assembleia, e o conselho acompanha.',
        ],
      },
      {
        id: 'meio-termo', title: 'Existe meio-termo',
        blocks: [
          'O síndico morador pode continuar no cargo com uma ferramenta que organize pedidos, contas e prazos. Veja [a Gestão Inteligente para condomínios](/para-condominios).',
          'Se o prédio prefere passar a função para um profissional, veja [como funciona a sindicatura da Pampa Devs](/sindicatura) em Porto Alegre e região.',
        ],
      },
    ],
    sources: [
      { name: 'Código Civil (Lei 10.406/2002), arts. 1.347 e 1.348', url: civilCode },
      { name: 'SíndicoNet: pesquisa Datafolha e Superlógica sobre o síndico brasileiro (2025)', url: managerSurvey },
      { name: 'SíndicoNet: síndico profissional ou morador', url: managerComparison },
      { name: 'SíndicoNet: remuneração do síndico profissional', url: managerPay },
    ],
    checkedOn: '2026-12-22',
  },

  assembly: {
    title: 'Assembleia de condomínio: convocação, quórum e voto online',
    snippet: 'Quantos votos cada decisão exige, quem pode convocar e votar e como fazer assembleia online válida. Tabela de quórum com os artigos do Código Civil.',
    heading: 'Assembleia de condomínio: convocação, quórum e voto online',
    label: 'Assembleia: quórum e voto online',
    answer: 'Na maioria dos assuntos, a assembleia de condomínio decide pela maioria dos votos dos presentes em segunda convocação. Mudar a convenção exige dois terços dos votos dos condôminos, e obra útil, a maioria de todos eles. Todos precisam ser convocados, e o voto online vale desde 2022, a não ser que a convenção proíba.',
    sections: [
      {
        id: 'quorum', title: 'Quórum: quantos votos cada decisão exige',
        blocks: [
          {
            caption: 'Votos exigidos para cada decisão da assembleia',
            columns: ['Decisão', 'Votos necessários', 'Código Civil'],
            rows: [
              ['Contas, orçamento e eleição do síndico', 'Maioria dos presentes, em segunda convocação', 'arts. 1.350 e 1.353'],
              ['Destituir o síndico', 'Maioria dos presentes, segundo o STJ', 'art. 1.349'],
              ['Obra necessária (conserto, segurança)', 'Dispensa votação. Se for cara e não urgente, passa pela assembleia.', 'art. 1.341, §§ 1º a 3º'],
              ['Obra útil (melhora o uso)', 'Maioria dos condôminos', 'art. 1.341, II'],
              ['Obra voluptuária (embelezamento, lazer)', 'Dois terços dos condôminos', 'art. 1.341, I'],
              ['Ampliar ou acrescentar algo nas áreas comuns', 'Dois terços dos votos dos condôminos', 'art. 1.342'],
              ['Mudar a convenção', 'Dois terços dos votos dos condôminos', 'art. 1.351'],
              ['Mudar o uso do prédio ou da unidade', 'Dois terços dos votos dos condôminos', 'art. 1.351'],
              ['Multar quem descumpre as regras repetidamente', 'Três quartos dos condôminos restantes', 'art. 1.337'],
              ['Construir mais um andar ou prédio com novas unidades', 'Todos os condôminos', 'art. 1.343'],
            ],
          },
          `Em primeira convocação, a regra geral pede a maioria dos presentes que representem pelo menos metade das frações ideais. Na segunda, basta a maioria dos presentes ([Código Civil, arts. 1.352 e 1.353](${civilCode})). O voto pesa conforme a fração ideal de cada unidade, salvo se a convenção disser outra coisa.`,
        ],
      },
      {
        id: 'convocacao', title: 'Como convocar sem risco de anular',
        blocks: [
          { list: [
            `**Quem convoca:** o síndico. Se ele não convocar, um quarto dos condôminos pode ([Código Civil, arts. 1.350 e 1.355](${civilCode})).`,
            '**Quem é convocado:** todos os condôminos. Se faltar algum, a assembleia não pode decidir (art. 1.354).',
            '**Prazo:** o que está na convenção. A lei não fixa um número de dias.',
            '**Pauta:** cada assunto que vai a voto, com clareza. Decidir algo que não estava na pauta abre espaço para anular.',
            '**Prova:** guarde o comprovante de envio para cada unidade.',
          ] },
          'Pelo menos uma vez por ano a assembleia precisa aprovar o orçamento e as contas.',
        ],
      },
      {
        id: 'online', title: 'Assembleia online: o que a lei exige',
        blocks: [
          `A convocação, a reunião e a votação podem ser eletrônicas, ou parte presencial e parte online ([Código Civil, art. 1.354-A, incluído pela Lei 14.309/2022](${onlineAssembly})). As condições:`,
          { list: [
            'a convenção não proibir;',
            'todos poderem falar, debater e votar;',
            'a convocação avisar que é eletrônica e explicar como acessar, falar e votar;',
            'a ata sair só depois da soma e da divulgação de todos os votos.',
          ] },
          'O condomínio não responde por falha no aparelho ou na internet do morador.',
        ],
      },
      {
        id: 'sessao-permanente', title: 'Faltou quórum? A sessão pode continuar',
        blocks: [
          `Quando a decisão pede um quórum especial e ele não é atingido, a maioria dos presentes pode deixar a sessão aberta. A continuação é marcada para até 60 dias depois, os ausentes são convocados de novo, e tudo termina em até 90 dias. Os votos já dados continuam valendo ([Código Civil, art. 1.353](${civilCode})).`,
        ],
      },
      {
        id: 'quem-vota', title: 'Quem pode votar',
        blocks: [
          { list: [
            `**Proprietário em dia.** Quem deve ao condomínio não vota ([Código Civil, art. 1.335, III](${civilCode})).`,
            '**Procurador.** Veja na convenção se há limite de procurações por pessoa.',
            `**Inquilino.** A [Lei 4.591/1964, art. 24, § 4º](${condoLaw}), permite o voto dele quando o dono não comparece e o assunto não é despesa extraordinária. A aplicação hoje é discutida, então siga a convenção ou peça uma procuração.`,
          ] },
        ],
      },
      {
        id: 'depois', title: 'Depois da assembleia',
        blocks: [
          `Comunique o que foi decidido a todos. A [Lei 4.591/1964, art. 24, § 2º](${condoLaw}), dá oito dias para o síndico fazer isso. O que foi aprovado vale também para quem faltou.`,
          'Na Gestão Inteligente, a ata fica guardada e o morador a recebe pelo WhatsApp quando pede. Há também enquetes para ouvir o prédio antes da reunião, que não substituem o voto da assembleia. Veja [a ferramenta para condomínios](/para-condominios).',
        ],
      },
    ],
    sources: [
      { name: 'Código Civil (Lei 10.406/2002), arts. 1.335, 1.337, 1.341 a 1.343 e 1.349 a 1.355', url: civilCode },
      { name: 'Lei 14.309/2022 (assembleia eletrônica e sessão permanente)', url: onlineAssembly },
      { name: 'Lei 4.591/1964, art. 24', url: condoLaw },
      { name: 'STJ: destituição do síndico pela maioria dos presentes (REsp 1.266.016)', url: dismissalRuling },
    ],
    checkedOn: '2026-12-22',
  },

  accounts: {
    title: 'Prestação de contas do condomínio: o que o síndico deve mostrar',
    snippet: 'Uma vez por ano, em assembleia, com receitas, despesas e comprovantes. Veja o que conferir, como pedir os documentos e o que fazer se o síndico negar.',
    heading: 'Prestação de contas do condomínio: o que o síndico precisa mostrar',
    label: 'Prestação de contas do condomínio',
    answer: 'O síndico presta contas à assembleia pelo menos uma vez por ano e sempre que ela exigir. Ele precisa mostrar o que entrou, o que saiu, o saldo e o comprovante de cada despesa. Todo condômino pode examinar os documentos, que ficam guardados por cinco anos.',
    sections: [
      {
        id: 'o-que-mostrar', title: 'O que precisa aparecer nas contas',
        blocks: [
          {
            caption: 'O que conferir em cada parte da prestação de contas',
            columns: ['O que é', 'O que conferir'],
            rows: [
              ['Receitas', 'Cotas recebidas, multas, aluguel do salão e rendimentos'],
              ['Despesas', 'Valor, fornecedor, data e nota ou recibo de cada uma'],
              ['Saldo', 'Se bate com o extrato do banco no último dia do mês'],
              ['Fundo de reserva', 'Quanto entrou, quanto saiu e quem aprovou o uso'],
              ['Inadimplência', 'O total em atraso e o que está sendo cobrado'],
              ['Previsto e gasto', 'A diferença entre o orçamento aprovado e o que foi pago'],
              ['Impostos e funcionários', 'Guias de INSS, FGTS e retenções pagas'],
            ],
          },
          'A lei exige as contas, mas não traz um modelo. Esta lista é a que recomendamos para que qualquer morador consiga acompanhar.',
        ],
      },
      {
        id: 'prazo', title: 'Quando o síndico presta contas',
        blocks: [
          `Todo ano, na assembleia ordinária, e também quando for exigido ([Código Civil, arts. 1.348, VIII, e 1.350](${civilCode})). A convenção pode pedir mais, como um balancete mensal.`,
          'Mesmo sem essa regra, vale mostrar as contas todo mês. Um erro de março é fácil de resolver em abril e difícil de explicar em dezembro.',
        ],
      },
      {
        id: 'conselho', title: 'O papel do conselho fiscal',
        blocks: [
          `O condomínio pode ter um conselho fiscal de três membros, eleito pela assembleia por até dois anos, que dá parecer sobre as contas ([Código Civil, art. 1.356](${civilCode})). O parecer orienta, mas quem aprova ou rejeita é a assembleia.`,
        ],
      },
      {
        id: 'pedir', title: 'Como o morador pode ver os documentos',
        blocks: [
          { list: [
            '**Peça por escrito**, dizendo o período e quais documentos quer ver.',
            '**Combine dia e forma.** Pode ser no local ou por cópia digital.',
            '**Leve as dúvidas ao conselho** antes da assembleia.',
          ] },
          `O STJ reconhece que todo condômino pode examinar os documentos da administração. Mas quem exige as contas na Justiça é a assembleia, e não um morador sozinho ([REsp 2.050.372](${accountsRuling})).`,
          `Os documentos precisam ser guardados por cinco anos ([Lei 4.591/1964, art. 22, § 1º, "g"](${condoLaw})).`,
        ],
      },
      {
        id: 'se-negar', title: 'E se o síndico não prestar contas',
        blocks: [
          { list: [
            '**1. Notifique por escrito**, com prazo para resposta.',
            `**2. Convoque a assembleia.** Um quarto dos condôminos pode fazer isso ([Código Civil, art. 1.350, § 1º](${civilCode})).`,
            '**3. Vote as contas.** Se elas não convencem, a assembleia pode rejeitar ou contratar uma auditoria.',
            '**4. Decida sobre o cargo.** Não prestar contas é motivo previsto em lei para destituir. Veja [como trocar de síndico](/artigos/como-trocar-de-sindico).',
          ] },
        ],
      },
      {
        id: 'transparencia', title: 'Como deixar as contas à vista',
        blocks: [
          'A desconfiança quase sempre nasce da falta de informação. Publique cada despesa com o comprovante, no mês em que ela acontece, em um lugar que todos possam abrir.',
          'Na Gestão Inteligente, os moradores veem o que entrou e o que saiu, com o comprovante que a equipe anexou a cada despesa. A ferramenta só registra: não emite boleto nem movimenta dinheiro. Veja [como funciona para condomínios](/para-condominios).',
        ],
      },
    ],
    sources: [
      { name: 'Código Civil (Lei 10.406/2002), arts. 1.348, 1.350 e 1.356', url: civilCode },
      { name: 'Lei 4.591/1964, art. 22', url: condoLaw },
      { name: 'Lex: STJ decide que condômino sozinho não pode exigir contas na Justiça (REsp 2.050.372)', url: accountsRuling },
    ],
    checkedOn: '2026-12-22',
  },

  noiseFine: {
    title: 'Multa por barulho no condomínio: valor, limite e como aplicar',
    snippet: 'A multa vai até cinco vezes a cota mensal, e até dez em caso extremo. Veja como aplicar sem anular, qual horário vale e a quem reclamar em Porto Alegre.',
    heading: 'Multa por barulho no condomínio: valor, limite e como aplicar',
    label: 'Multa por barulho',
    answer: 'A multa por barulho é a que está na convenção, com limite de cinco vezes a contribuição mensal: com cota de R$ 600, no máximo R$ 3.000. Se o comportamento é antissocial e se repete a ponto de impedir a convivência, o limite sobe para dez vezes. O barulho que incomoda pode ser punido a qualquer hora, e não só depois das 22h.',
    sections: [
      {
        id: 'valores', title: 'O valor da multa em cada caso',
        blocks: [
          {
            caption: 'Limite da multa conforme a gravidade',
            columns: ['Situação', 'Limite', 'Quem decide'],
            rows: [
              ['Barulho que prejudica o sossego', 'O valor da convenção, até 5 vezes a cota mensal', 'O síndico aplica, se a multa está na convenção. Se não está, dois terços dos demais condôminos.'],
              ['Descumprimento repetido', 'Até 5 vezes a cota mensal, conforme a gravidade e a repetição', 'Três quartos dos demais condôminos'],
              ['Comportamento antissocial repetido, que impede a convivência', 'Até 10 vezes a cota mensal', 'O condomínio, com decisão da assembleia'],
            ],
          },
          `As regras estão no [Código Civil, arts. 1.336, § 2º, e 1.337](${civilCode}). A convenção costuma prever advertência antes da primeira multa: confira a sua.`,
        ],
      },
      {
        id: 'horario', title: 'Existe horário em que o barulho é liberado?',
        blocks: [
          `Não. O dever de não prejudicar o sossego vale o dia inteiro ([Código Civil, art. 1.336, IV](${civilCode})). O regimento costuma marcar um período de silêncio, muitas vezes das 22h às 7h, em que a tolerância é menor.`,
          'Barulho normal de morar, como passos, criança brincando de dia e móvel arrastado uma vez, em geral não é infração. O que pesa é a intensidade, a duração e a repetição. Obra tem regra própria: veja [os horários de reforma em apartamento](/artigos/reforma-em-apartamento-regras).',
        ],
      },
      {
        id: 'como-aplicar', title: 'Como aplicar a multa sem que ela seja anulada',
        blocks: [
          { list: [
            '**1. Registre.** Data, hora, tipo de barulho e quem reclamou. Mais de uma unidade reclamando ajuda.',
            '**2. Converse.** Muitas vezes o vizinho não sabe que incomoda.',
            '**3. Advirta por escrito**, citando o artigo do regimento.',
            '**4. Notifique e abra prazo para defesa**, com a descrição do que aconteceu.',
            '**5. Decida e comunique** o resultado, com o valor e o motivo.',
            '**6. Cobre** junto com a cota, em linha separada.',
          ] },
          `O STJ já anulou multa por comportamento antissocial aplicada sem direito de defesa ([REsp 1.365.279](${defenceRuling})). O caso era de multa mais grave, mas dar prazo de defesa em todas é o caminho mais seguro.`,
        ],
      },
      {
        id: 'reclamar', title: 'O que fazer se o vizinho faz barulho',
        blocks: [
          { list: [
            'avise o síndico por escrito, com data e hora;',
            'guarde gravações e combine com outros vizinhos incomodados;',
            'peça que a reclamação seja registrada e acompanhe a resposta;',
            'se nada mudar, procure o Juizado Especial Cível.',
          ] },
          `Na hora do barulho, a Brigada Militar atende pelo 190. Perturbar o sossego com gritaria, som alto ou animal é contravenção penal ([Decreto-Lei 3.688/1941, art. 42](${quietLaw})).`,
        ],
      },
      {
        id: 'porto-alegre', title: 'Em Porto Alegre, a Prefeitura resolve?',
        blocks: [
          `Só quando o barulho vem de comércio, serviço ou indústria: a denúncia é pelo 156, opção 9. Festa, som e cachorro de vizinho ficam de fora, e a própria [Prefeitura indica o Juizado Especial Cível](${noiseService}).`,
        ],
      },
      {
        id: 'inquilino', title: 'Se quem faz barulho é inquilino',
        blocks: [
          'A cobrança da multa vai para a unidade, e o proprietário acerta com o inquilino conforme o contrato de aluguel. Por isso, notifique os dois.',
        ],
      },
      {
        id: 'evitar', title: 'Como evitar que vire briga',
        blocks: [
          'Regra que ninguém leu não funciona. Lembre o horário de silêncio de tempos em tempos e responda toda reclamação, mesmo que a resposta seja "estamos verificando".',
          'Na Gestão Inteligente, o morador pergunta pelo WhatsApp o que diz o regimento e registra a reclamação, que chega à equipe com data e hora. Veja [a ferramenta para condomínios](/para-condominios).',
        ],
      },
    ],
    sources: [
      { name: 'Código Civil (Lei 10.406/2002), arts. 1.336 e 1.337', url: civilCode },
      { name: 'STJ: multa por comportamento antissocial exige direito de defesa (REsp 1.365.279)', url: defenceRuling },
      { name: 'Prefeitura de Porto Alegre: fiscalização de poluição sonora', url: noiseService },
      { name: 'Decreto-Lei 3.688/1941 (contravenções penais), art. 42', url: quietLaw },
    ],
    checkedOn: '2026-12-22',
  },
}
