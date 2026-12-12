import Stack from '@mui/material/Stack'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { Button } from '../button/Button'
import { Drawer } from './Drawer'

const meta = {
  title: 'Navigation/Drawer',
  component: Drawer,
  args: { label: 'Building information', children: 'The building office is open on weekdays.' },
  argTypes: {
    label: { control: 'text' },
    anchor: { control: 'select', options: ['left', 'right', 'top', 'bottom'] },
  },
} satisfies Meta<typeof Drawer>

export default meta
type Story = StoryObj<typeof meta>

export const Temporary: Story = {
  render: function TemporaryDrawer(args) {
    const [open, setOpen] = useState(false)

    return (
      <>
        <Button onClick={() => setOpen(true)}>Open building information</Button>
        <Drawer {...args} open={open} onClose={() => setOpen(false)}>
          <Stack spacing={2} sx={{ p: 2 }}>
            {args.children}
            <Button onClick={() => setOpen(false)}>Close</Button>
          </Stack>
        </Drawer>
      </>
    )
  },
}
