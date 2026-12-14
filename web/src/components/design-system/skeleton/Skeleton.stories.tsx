import type { Meta, StoryObj } from '@storybook/react-vite'
import { Skeleton } from './Skeleton'

const meta = { title: 'Feedback/Skeleton', component: Skeleton, args: { rows: 5 } } satisfies Meta<typeof Skeleton>

export default meta
type Story = StoryObj<typeof meta>

export const List: Story = {}
export const Short: Story = { args: { rows: 2 } }
