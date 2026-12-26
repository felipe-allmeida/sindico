import { expect, it } from 'vitest'
import { routes } from './routes'

it('gives each entry of the menu an icon of its own, so no two screens look the same in it', () => {
  const icons = routes.flatMap((route) => (route.menu ? [route.menu.icon] : []))
  expect(icons.filter((icon, index) => icons.indexOf(icon) !== index)).toEqual([])
})

it('finds the route each screen declares beside its page, one address for each', () => {
  const paths = routes.map((route) => route.path)
  expect(paths.length).toBeGreaterThan(20)
  expect(paths.filter((path, index) => paths.indexOf(path) !== index)).toEqual([])
  expect(paths[0]).toBe('/')
})

it('keeps the screens in their turn, which is the order of the menu', () => {
  const turns = routes.map((route) => route.order)
  expect(turns).toEqual([...turns].sort((a, b) => a - b))
  expect(routes.filter((route) => route.menu).map((route) => route.path).slice(0, 4)).toEqual(['/', '/tickets', '/conversations', '/commitments'])
})
