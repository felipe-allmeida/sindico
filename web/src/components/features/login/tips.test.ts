import { describe, expect, it } from 'vitest'
import { features } from '../../../app/features'
import { t } from '../../../i18n'
import { signInTips } from './tips'

describe('signInTips', () => {
  it('has one tip for each screen it tells about, with the name of the screen and what is done there', () => {
    const tips = signInTips(t)

    expect(tips.map((tip) => tip.where)).toEqual(['Avisos', 'Informações', 'Reservas', 'Documentos', 'Contas', 'Chamados', 'Conversas', 'Unidades'])
    expect(tips[0]).toEqual({ where: 'Avisos', text: 'Um aviso publicado em Avisos chega no WhatsApp de cada morador cadastrado.' })
    expect(tips[7]).toEqual({ where: 'Unidades', text: 'Cadastre todas as unidades e moradores de uma vez enviando uma planilha em Unidades.' })
  })

  it('tips of a part that is off are not shown', () => {
    features.accounts = false

    const tips = signInTips(t)

    expect(tips).toHaveLength(7)
    expect(tips.filter((tip) => tip.where === 'Contas' || tip.text.includes('Contas'))).toEqual([])
  })

  it('leaves out every tip of the parts that are off', () => {
    features.accounts = false
    features.documents = false

    expect(signInTips(t).map((tip) => tip.where)).toEqual(['Avisos', 'Informações', 'Reservas', 'Chamados', 'Conversas', 'Unidades'])
  })
})
