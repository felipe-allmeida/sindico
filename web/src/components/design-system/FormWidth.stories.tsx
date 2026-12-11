import Stack from '@mui/material/Stack'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { ReactElement } from 'react'
import { Button, Checkbox, RadioGroup, Select, TextField } from './index'

type FormWidthExampleProps = { width: number }

function FormWidthExample({ width }: FormWidthExampleProps): ReactElement {
  return (
    <Stack component="form" aria-label="Notice preferences" spacing={2} sx={{ width: '100%', maxWidth: width }}
      onSubmit={(event) => event.preventDefault()}
    >
      <TextField label="Email address" name="email" type="email" autoComplete="email" />
      <Select label="Building" name="building" options={[{ value: 'one', label: 'Building one' }]} />
      <Checkbox label="Email me about new building notices" name="notices" />
      <RadioGroup label="Frequency" name="frequency" row options={[
        { value: 'daily', label: 'Daily' },
        { value: 'weekly', label: 'Weekly summary' },
      ]} />
      <Button type="submit" variant="contained">Save preferences</Button>
    </Stack>
  )
}

const meta = {
  title: 'Inputs/Form Width',
  component: FormWidthExample,
  parameters: { layout: 'padded' },
  args: { width: 320 },
  argTypes: {
    width: { control: { type: 'range', min: 160, max: 640, step: 8 }, description: 'Maximum width of the parent in pixels.' },
  },
} satisfies Meta<typeof FormWidthExample>

export default meta
type Story = StoryObj<typeof meta>

export const Narrow: Story = { args: { width: 240 } }
export const Wide: Story = { args: { width: 480 } }
