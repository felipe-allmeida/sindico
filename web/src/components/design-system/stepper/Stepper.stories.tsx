import type { Meta, StoryObj } from '@storybook/react-vite'
import { Stepper } from './Stepper'

const meta = {
  title: 'Layout/Stepper',
  component: Stepper,
  parameters: { layout: 'padded' },
  args: {
    steps: [
      { title: 'First conversation', text: 'Tell us about your building and what it needs.' },
      { title: 'Proposal', text: 'Review the scope and the terms.' },
      { title: 'Hiring', text: 'Confirm the proposal and plan the transition.' },
    ],
  },
} satisfies Meta<typeof Stepper>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
