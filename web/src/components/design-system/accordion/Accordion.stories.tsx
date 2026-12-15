import type { Meta, StoryObj } from '@storybook/react-vite'
import { Accordion } from './Accordion'

const meta = {
  title: 'Layout/Accordion',
  component: Accordion,
  parameters: { layout: 'padded' },
  args: { title: 'Pool hours', children: 'The pool is open daily from 8 a.m. to 8 p.m.' },
  argTypes: { title: { control: 'text' }, children: { control: 'text' }, disabled: { control: 'boolean' } },
} satisfies Meta<typeof Accordion>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const InitiallyExpanded: Story = { args: { defaultExpanded: true } }
export const Native: Story = { args: { native: true } }
