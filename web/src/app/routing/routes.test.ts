import { expect, it } from 'vitest'
import { routes } from './routes'

it('gives each entry of the menu an icon of its own, so no two screens look the same in it', () => {
  const icons = routes.flatMap((route) => (route.menu ? [route.menu.icon] : []))
  expect(icons.filter((icon, index) => icons.indexOf(icon) !== index)).toEqual([])
})
