import { articleText } from '../i18n/articles.pt-BR'
import type { NavLink } from './LandingLayout'
import { articles, publicPath, type ArticleId } from './pages'

/** The links to the articles, for the footer of the other pages; an article leaves itself out. */
export function articleLinks(current?: ArticleId): NavLink[] {
  return articles.filter((id) => id !== current).map((id) => ({ href: publicPath(id), label: articleText[id].label }))
}
