import type { Meta, StoryObj } from '@storybook/react-vite'
import { Card } from './Card'
import { Column } from './Column'
import { Row } from './Row'
import { TextField } from './TextField'

const meta = {
  title: 'Layout/Row and Column',
  component: Row,
  subcomponents: { Column },
  parameters: { layout: 'padded' },
  args: { spacing: 2 },
  argTypes: {
    spacing: { control: { type: 'number', min: 0 } },
  },
} satisfies Meta<typeof Row>

export default meta
type Story = StoryObj<typeof meta>

export const FixedSpans: Story = {
  args: {
    children: <>
      <Column span={8}><Card title="Maintenance">Elevator inspection on Friday.</Card></Column>
      <Column span={4}><Card title="Notices">One new notice.</Card></Column>
      <Column><Card title="Upcoming visits">The next visit is on Monday.</Card></Column>
    </>,
  },
}

export const ResponsiveSpans: Story = {
  args: {
    children: <>
      <Column span={{ sm: 6 }}><TextField label="First name" name="given-name" autoComplete="given-name" /></Column>
      <Column span={{ sm: 6 }}><TextField label="Last name" name="family-name" autoComplete="family-name" /></Column>
      <Column><TextField label="Email address" name="email" type="email" autoComplete="email" /></Column>
    </>,
  },
}
