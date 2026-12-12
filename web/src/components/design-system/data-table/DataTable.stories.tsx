import type { Meta, StoryObj } from '@storybook/react-vite'
import { Chip } from '../chip/Chip'
import { DataTable } from './DataTable'
import type { DataTableProps } from './DataTable'

type Notice = { id: string; title: string; status: string; views: number }

const columns: DataTableProps<Notice>['columns'] = [
  { id: 'title', header: 'Title', rowHeader: true, renderCell: (notice) => notice.title },
  { id: 'status', header: 'Status', renderCell: (notice) => <Chip label={notice.status} /> },
  { id: 'views', header: 'Views', align: 'right', renderCell: (notice) => notice.views },
]

const NoticeTable = DataTable<Notice>
const meta = {
  title: 'Display/DataTable',
  component: NoticeTable,
  parameters: { layout: 'padded' },
  args: {
    caption: 'Building notices',
    columns,
    rows: [
      { id: 'inspection', title: 'Elevator inspection', status: 'Published', views: 28 },
      { id: 'pool', title: 'Pool maintenance', status: 'Draft', views: 0 },
    ],
    getRowId: (notice: Notice) => notice.id,
    emptyMessage: 'No notices to display.',
  },
  argTypes: { caption: { control: 'text' }, emptyMessage: { control: 'text' } },
} satisfies Meta<typeof NoticeTable>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Empty: Story = { args: { rows: [] } }
