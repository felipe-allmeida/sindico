import type { Meta, StoryObj } from '@storybook/react-vite'
import { Card } from '../card/Card'
import { Column } from '../column/Column'
import { Row } from './Row'

const meta = {
  title: 'Layout/Row',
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
      <Column xs={6}><Card title="Maintenance">Elevator inspection on Friday.</Card></Column>
      <Column xs={6}><Card title="Notices">One new notice.</Card></Column>
    </>,
  },
}
