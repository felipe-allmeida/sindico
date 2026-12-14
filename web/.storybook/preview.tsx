import type { Preview } from '@storybook/react-vite'
import { SiteTheme } from '../src/theme/SiteTheme'

const preview: Preview = {
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  // The stories wear the theme of the site: its colours, fonts, corners and light or dark scheme.
  decorators: [(Story) => <SiteTheme><Story /></SiteTheme>],
}

export default preview
