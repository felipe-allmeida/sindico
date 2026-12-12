import OutlinedInput from '@mui/material/OutlinedInput'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Label } from './Label'

const meta = {
  title: 'Inputs/Label',
  component: Label,
  parameters: { layout: 'padded' },
  args: {
    htmlFor: 'unit-number',
    label: 'Unit number',
    helperText: 'Enter the number shown on your door.',
    helperTextId: 'unit-number-help',
    children: <OutlinedInput id="unit-number" aria-describedby="unit-number-help" size="small" fullWidth />,
  },
  argTypes: { label: { control: 'text' }, helperText: { control: 'text' } },
} satisfies Meta<typeof Label>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
