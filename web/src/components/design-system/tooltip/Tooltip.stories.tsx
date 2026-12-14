import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '../button/Button'
import { Tooltip } from './Tooltip'

const meta = {
  title: 'Feedback/Tooltip',
  component: Tooltip,
  args: {
    title: 'Download a PDF copy of this report.',
    children: <Button variant="outlined">Download</Button>,
  },
  argTypes: {
    title: { control: 'text' },
    placement: { control: 'select', options: ['top', 'right', 'bottom', 'left'] },
  },
} satisfies Meta<typeof Tooltip>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
