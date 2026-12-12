import type { Meta, StoryObj } from '@storybook/react-vite'
import { Card } from '../card/Card'
import { Row } from '../row/Row'
import { Column } from './Column'

const spanControl = { control: { type: 'number', min: 1, max: 12, step: 1 } } as const
const notices = <Card title="Notices">One new notice.</Card>
const visits = <Card title="Upcoming visits">The next visit is on Monday.</Card>
const inspection = <Card title="Maintenance">Elevator inspection on Friday.</Card>

const meta = {
  title: 'Layout/Column',
  component: Column,
  parameters: { layout: 'padded' },
  render: (args) => <Row><Column {...args} /></Row>,
  args: {
    children: inspection,
  },
  argTypes: { xs: spanControl, sm: spanControl, md: spanControl, lg: spanControl, xl: spanControl },
} satisfies Meta<typeof Column>

export default meta
type Story = StoryObj<typeof meta>

export const HalfWidth: Story = { args: { xs: 6 } }

export const Responsive: Story = {
  args: { sm: 12, md: 8 },
}

export const MixedSpans: Story = {
  args: { xs: 4 },
  render: (args) => (
    <Row>
      <Column {...args} />
      <Column xs={8}>{notices}</Column>
      <Column xs={12}>{visits}</Column>
    </Row>
  ),
}

export const ResponsiveColumns: Story = {
  args: { sm: 12, md: 4 },
  render: (args) => (
    <Row>
      <Column {...args} />
      <Column {...args}>{notices}</Column>
      <Column {...args}>{visits}</Column>
    </Row>
  ),
}
