import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { ptBR } from './pt-BR'

/** The language the panel is shown in. Texts are written in English in the code and translated through the catalog. */
export const language = 'pt-BR'

void i18n.use(initReactI18next).init({
  lng: language,
  resources: { [language]: { translation: ptBR } },
  // The key is the English text itself, so a missing translation shows the English text.
  fallbackLng: false,
  keySeparator: false,
  nsSeparator: false,
  returnEmptyString: false,
  initAsync: false,
  interpolation: { escapeValue: false },
})

/** Translates a text outside React components (labels, dates, form validation, API errors). */
export const t = i18n.t.bind(i18n)

export default i18n
