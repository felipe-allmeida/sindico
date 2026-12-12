import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { Button } from '../button/Button'
import { ButtonGroup } from './ButtonGroup'

const meta = {
  title: 'Actions/ButtonGroup',
  component: ButtonGroup,
  args: {
    label: 'Document actions',
    children: [
      <Button key="preview" onClick={fn()}>Preview</Button>,
      <Button key="print" onClick={fn()}>Print</Button>,
    ],
  },
  argTypes: {
    label: { control: 'text' },
    orientation: { control: 'select', options: ['horizontal', 'vertical'] },
    variant: { control: 'select', options: ['text', 'outlined', 'contained'] },
    disabled: { control: 'boolean' },
  },
} satisfies Meta<typeof ButtonGroup>

export default meta
type Story = StoryObj<typeof meta>

export const Horizontal: Story = {}
export const Vertical: Story = { args: { orientation: 'vertical' } }
