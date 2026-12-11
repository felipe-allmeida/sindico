import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import {
  Alert, Avatar, Button, ButtonGroup, Card, Checkbox, Chip, Column, DataTable,
  LinearProgress, RadioGroup, Row, Select, TextField, Tooltip,
} from '..'
import type { DataTableProps } from '..'

describe('Button', () => {
  it('preserves label casing, takes keyboard focus, and submits its form', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn((event) => event.preventDefault())
    render(<form onSubmit={onSubmit}><Button type="submit">Save changes</Button></form>)

    const button = screen.getByRole('button', { name: 'Save changes' })
    expect(button).toHaveStyle({ textTransform: 'none' })
    expect(button).toHaveClass('MuiButton-fullWidth')
    await user.tab()
    expect(button).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(onSubmit).toHaveBeenCalledOnce()
  })

  it('blocks activation when disabled or loading', () => {
    const onClick = vi.fn()
    const { rerender } = render(<Button disabled onClick={onClick}>Save</Button>)

    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Save' })
    expect(button).toBeDisabled()
    button.click()

    rerender(<Button loading onClick={onClick}>Save</Button>)
    expect(button).toBeDisabled()
    expect(screen.getByRole('progressbar')).toBeInTheDocument()
    button.click()
    expect(onClick).not.toHaveBeenCalled()
  })
})

describe('ButtonGroup', () => {
  it('names the group and passes shared variant and width to keyboard-accessible buttons', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<ButtonGroup label="Document actions" variant="outlined" fullWidth>
      <Button onClick={onClick}>Preview</Button>
      <Button>Print</Button>
    </ButtonGroup>)

    const group = screen.getByRole('group', { name: 'Document actions' })
    const button = within(group).getByRole('button', { name: 'Preview' })
    expect(button).toHaveClass('MuiButton-outlined', 'MuiButton-fullWidth')
    await user.tab()
    expect(button).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(onClick).toHaveBeenCalledOnce()
  })
})

describe('DataTable', () => {
  type Notice = { id: string; title: string; views: number }
  const columns: DataTableProps<Notice>['columns'] = [
    { id: 'title', header: 'Title', rowHeader: true, renderCell: (notice) => notice.title },
    { id: 'views', header: 'Views', align: 'right', renderCell: (notice) => notice.views },
  ]

  it('renders a named table with scoped headers and a keyboard-focusable container', async () => {
    const user = userEvent.setup()
    render(<DataTable caption="Notices" columns={columns} getRowId={(row) => row.id}
      rows={[{ id: 'inspection', title: 'Elevator inspection', views: 28 }]}
    />)

    const region = screen.getByRole('region', { name: 'Notices' })
    await user.tab()
    expect(region).toHaveFocus()
    const table = within(region).getByRole('table', { name: 'Notices' })
    expect(within(table).getByRole('columnheader', { name: 'Views' })).toHaveAttribute('scope', 'col')
    expect(within(table).getByRole('rowheader', { name: 'Elevator inspection' })).toHaveAttribute('scope', 'row')
    expect(within(table).getByRole('cell', { name: '28' })).toBeVisible()
  })

  it('spans all columns with the supplied empty message', () => {
    render(<DataTable caption="Notices" columns={columns} getRowId={(row) => row.id} rows={[]} emptyMessage="No notices." />)
    expect(screen.getByRole('cell', { name: 'No notices.' })).toHaveAttribute('colspan', '2')
  })
})

describe('Tooltip', () => {
  it('describes a focused button and closes on Escape', async () => {
    const user = userEvent.setup()
    render(<Tooltip title="Download a PDF copy."><Button>Download</Button></Tooltip>)

    const button = screen.getByRole('button', { name: 'Download' })
    await user.tab()
    expect(button).toHaveFocus()
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Download a PDF copy.')
    expect(button).toHaveAccessibleName('Download')
    expect(button).toHaveAccessibleDescription('Download a PDF copy.')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument())
    expect(button).toHaveFocus()
  })
})

describe('TextField', () => {
  it('keeps the visible label above the input and the validation message below it', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<TextField id="email" label="Email" required error helperText="Email is required." onChange={onChange} />)

    const field = screen.getByRole('textbox', { name: 'Email' })
    const label = screen.getByText('Email', { selector: 'label' })
    const description = screen.getByText('Email is required.')
    expect(label).toHaveAttribute('for', 'email')
    expect(label.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(field.compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(field).toBeRequired()
    expect(field).toBeInvalid()
    expect(field).toHaveAccessibleDescription('Email is required.')
    await user.click(label)
    expect(field).toHaveFocus()
    await user.keyboard('a')
    expect(field).toHaveValue('a')
    expect(onChange).toHaveBeenCalledOnce()
  })

  it('announces a new error through the existing live region and keeps descriptions distinct', () => {
    const { rerender, container } = render(<>
      <TextField label="Email" />
      <TextField label="Name" helperText="Use your full name." />
    </>)

    const email = screen.getByRole('textbox', { name: 'Email' })
    const name = screen.getByRole('textbox', { name: 'Name' })
    const liveRegion = container.querySelector('[aria-live="polite"]')
    expect(liveRegion).toBeEmptyDOMElement()
    expect(email).not.toHaveAttribute('aria-describedby')
    expect(email.id).not.toBe(name.id)

    rerender(<>
      <TextField label="Email" error helperText="Enter a valid email address." />
      <TextField label="Name" helperText="Use your full name." />
    </>)

    expect(screen.getByText('Enter a valid email address.')).toBe(liveRegion)
    expect(email).toHaveAccessibleDescription('Enter a valid email address.')
    expect(name).toHaveAccessibleDescription('Use your full name.')
  })

  it('defaults to small and full width and accepts an explicit width opt-out', () => {
    render(<><TextField label="Full width" /><TextField label="Intrinsic width" fullWidth={false} /></>)

    const fullWidth = screen.getByRole('textbox', { name: 'Full width' })
    const intrinsicWidth = screen.getByRole('textbox', { name: 'Intrinsic width' })
    expect(fullWidth.closest('.MuiInputBase-root')).toHaveClass('MuiInputBase-sizeSmall')
    expect(fullWidth.closest('.MuiTextField-root')).toHaveClass('MuiFormControl-fullWidth')
    expect(intrinsicWidth.closest('.MuiTextField-root')).not.toHaveClass('MuiFormControl-fullWidth')
  })

  it('accepts multiline input and a disabled value', async () => {
    const user = userEvent.setup()
    render(<>
      <TextField label="Description" multiline minRows={2} helperText="Describe your request." />
      <TextField label="Contact email" disabled value="resident@example.test" />
    </>)

    const description = screen.getByRole('textbox', { name: 'Description' })
    expect(description).toHaveAccessibleDescription('Describe your request.')
    await user.type(description, 'First line{Enter}Second line')
    expect(description).toHaveValue('First line\nSecond line')
    const contact = screen.getByRole('textbox', { name: 'Contact email' })
    expect(contact).toBeDisabled()
    expect(contact).toHaveValue('resident@example.test')
  })
})

describe('Checkbox', () => {
  it('toggles through its visible label', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Checkbox label="Email notices" onChange={onChange} />)

    const checkbox = screen.getByRole('checkbox', { name: 'Email notices' })
    expect(checkbox.closest('label')).toHaveStyle({ width: '100%', margin: '0px' })
    expect(checkbox).not.toBeChecked()
    await user.click(screen.getByText('Email notices'))
    expect(checkbox).toBeChecked()
    expect(onChange).toHaveBeenCalledOnce()
  })

  it('preserves its checked state when disabled', async () => {
    const user = userEvent.setup()
    render(<Checkbox label="Email notices" checked disabled />)

    const checkbox = screen.getByRole('checkbox', { name: 'Email notices' })
    expect(checkbox).toBeDisabled()
    await user.click(screen.getByText('Email notices'))
    expect(checkbox).toBeChecked()
  })
})

const areas = [
  { value: 'terrace', label: 'Terrace' },
  { value: 'pool', label: 'Pool', disabled: true },
]

describe('Select', () => {
  it('starts with no selection and submits the selected option value', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<form aria-label="Reservation">
      <Select name="area" label="Common area" options={areas} onChange={onChange} />
    </form>)

    const field = screen.getByRole('combobox', { name: 'Common area' })
    expect(field.closest('.MuiTextField-root')).toHaveClass('MuiFormControl-fullWidth')
    const form = screen.getByRole<HTMLFormElement>('form', { name: 'Reservation' })
    expect(new FormData(form).get('area')).toBe('')

    await user.click(field)
    const listbox = screen.getByRole('listbox')
    expect(within(listbox).getByRole('option', { name: 'Pool' })).toHaveAttribute('aria-disabled', 'true')
    await user.click(within(listbox).getByRole('option', { name: 'Terrace' }))

    expect(field).toHaveTextContent('Terrace')
    expect(new FormData(form).get('area')).toBe('terrace')
    expect(onChange).toHaveBeenCalledExactlyOnceWith('terrace')
  })

  it('supports a default value and a controlled value', () => {
    render(<>
      <Select label="Proposed area" options={areas} defaultValue="terrace" />
      <Select label="Assigned area" options={areas} value="pool" disabled fullWidth={false} />
    </>)

    expect(screen.getByRole('combobox', { name: /Proposed area/ })).toHaveTextContent('Terrace')
    const assigned = screen.getByRole('combobox', { name: /Assigned area/ })
    expect(assigned.closest('.MuiTextField-root')).not.toHaveClass('MuiFormControl-fullWidth')
    expect(assigned).toHaveTextContent('Pool')
    expect(assigned).toHaveAttribute('aria-disabled', 'true')
  })

  it('associates the validation message with the combobox', () => {
    render(<Select label="Common area" options={areas} required error helperText="Choose an area." />)

    const field = screen.getByRole('combobox', { name: 'Common area' })
    expect(field).toBeRequired()
    expect(field).toBeInvalid()
    expect(field).toHaveAccessibleDescription('Choose an area.')
  })
})

const cadences = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly', disabled: true },
]

describe('RadioGroup', () => {
  it('exposes a labeled group and supports keyboard selection', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<RadioGroup label="Frequency" name="frequency" options={cadences} defaultValue="daily" onChange={onChange} />)

    const group = screen.getByRole('radiogroup', { name: 'Frequency' })
    expect(group.closest('fieldset')).toHaveClass('MuiFormControl-fullWidth')
    const daily = within(group).getByRole('radio', { name: 'Daily' })
    const weekly = within(group).getByRole('radio', { name: 'Weekly' })
    expect(daily).toBeChecked()
    expect(within(group).getByRole('radio', { name: 'Monthly' })).toBeDisabled()
    await user.tab()
    expect(daily).toHaveFocus()
    await user.keyboard('{ArrowDown}')

    expect(weekly).toBeChecked()
    expect(daily).not.toBeChecked()
    expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'weekly')
  })

  it('requires a selection in a form and describes the error on the group', async () => {
    const user = userEvent.setup()
    render(<form aria-label="Preferences">
      <RadioGroup label="Frequency" name="frequency" options={cadences} required error helperText="Choose a frequency." />
    </form>)

    const group = screen.getByRole('radiogroup', { name: 'Frequency' })
    const form = screen.getByRole<HTMLFormElement>('form', { name: 'Preferences' })
    expect(group).toHaveAttribute('aria-required', 'true')
    expect(group).toBeInvalid()
    expect(group).toHaveAccessibleDescription('Choose a frequency.')
    expect(form).toBeInvalid()

    await user.click(within(group).getByRole('radio', { name: 'Daily' }))
    expect(new FormData(form).get('frequency')).toBe('daily')
    expect(form).toBeValid()
  })

  it('can disable every option', () => {
    render(<RadioGroup label="Frequency" options={cadences} disabled />)
    for (const option of screen.getAllByRole('radio')) expect(option).toBeDisabled()
  })
})

describe('Alert', () => {
  it('announces a message without adding a dismissal action by default', () => {
    render(<Alert severity="warning">The pool is closed.</Alert>)
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('The pool is closed.')
    expect(within(alert).queryByRole('button')).not.toBeInTheDocument()
  })

  it('forwards dismissal from the labeled close button', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<Alert onClose={onClose} closeText="Dismiss notice">A notice was published.</Alert>)

    await user.click(screen.getByRole('button', { name: 'Dismiss notice' }))
    expect(onClose).toHaveBeenCalledOnce()
  })
})

describe('Card', () => {
  it('uses the outlined variant by default and accepts an explicit variant', () => {
    const { container, rerender } = render(<Card>Elevator inspection on Friday.</Card>)
    expect(container.firstElementChild).toHaveClass('MuiPaper-outlined')

    rerender(<Card variant="elevation">Elevator inspection on Friday.</Card>)
    expect(container.firstElementChild).toHaveClass('MuiPaper-elevation')
  })

  it('top-aligns the single-line text action beside the heading and supports keyboard activation', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<Card title="Annual elevator maintenance notice" action={{ label: 'View full notice', onClick }}>
      Elevator inspection on Friday.
    </Card>)

    const heading = screen.getByRole('heading', { name: 'Annual elevator maintenance notice' })
    const header = heading.closest('.MuiCardHeader-root') as HTMLElement
    const action = within(header).getByRole('button', { name: 'View full notice' })
    expect(action).not.toHaveClass('MuiButton-fullWidth')
    expect(header).toHaveStyle({ display: 'flex', justifyContent: 'space-between' })
    expect(action).toHaveClass('MuiButton-text')
    expect(action).toHaveStyle({ textTransform: 'none' })
    expect(action.parentElement).toHaveStyle({ alignSelf: 'flex-start', whiteSpace: 'nowrap' })

    await user.tab()
    expect(action).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('renders a semantic heading, content, and actions', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<Card title="Maintenance" headingLevel="h3" actions={<Button onClick={onClick}>View notice</Button>}>
      Elevator inspection on Friday.
    </Card>)

    expect(screen.getByRole('heading', { level: 3, name: 'Maintenance' })).toBeInTheDocument()
    expect(screen.getByText('Elevator inspection on Friday.')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'View notice' }))
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('supports content by itself', () => {
    render(<Card>Elevator inspection on Friday.</Card>)
    expect(screen.getByText('Elevator inspection on Friday.')).toBeVisible()
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  })
})

describe('Avatar', () => {
  it('gives an initials avatar the full accessible name', () => {
    render(<Avatar alt="Maria Lima">ML</Avatar>)
    expect(screen.getByRole('img', { name: 'Maria Lima' })).toHaveTextContent('ML')
  })

  it('maintains one accessible name when a photo fails and initials take its place', () => {
    const imageLoader = document.createElement('img')
    vi.spyOn(globalThis, 'Image').mockImplementation(function Image() { return imageLoader })
    render(<Avatar alt="Maria Lima" src="/avatar.jpg">ML</Avatar>)

    const avatar = screen.getByRole('img', { name: 'Maria Lima' })
    const photo = within(avatar).getByAltText('Maria Lima')
    expect(photo).toHaveAttribute('src', '/avatar.jpg')
    expect(photo).toHaveAttribute('aria-hidden', 'true')

    fireEvent.error(imageLoader)
    expect(screen.getByRole('img', { name: 'Maria Lima' })).toBe(avatar)
    expect(avatar).toHaveTextContent('ML')
    expect(photo).not.toBeInTheDocument()
  })
})

describe('Chip', () => {
  it('displays a status label as text', () => {
    render(<Chip label="Published" color="success" />)
    expect(screen.getByText('Published')).toBeVisible()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows an optional avatar without announcing initials alongside the visible name', () => {
    render(<Chip label="Maria Lima" avatar={<Avatar alt="">ML</Avatar>} />)
    expect(screen.getByText('Maria Lima')).toBeVisible()
    expect(screen.getByText('ML')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })
})

describe('LinearProgress', () => {
  it('names indeterminate progress and omits a progress value', () => {
    render(<LinearProgress label="Loading notices" />)
    const progress = screen.getByRole('progressbar', { name: 'Loading notices' })
    expect(progress).not.toHaveAttribute('aria-valuenow')
  })

  it('reports the current value and range for determinate progress', () => {
    render(<LinearProgress label="Uploading document" variant="determinate" min={10} max={30} value={17} />)
    const progress = screen.getByRole('progressbar', { name: 'Uploading document' })
    expect(progress).toHaveAttribute('aria-valuemin', '10')
    expect(progress).toHaveAttribute('aria-valuemax', '30')
    expect(progress).toHaveAttribute('aria-valuenow', '17')
  })

  it('reports actual progress separately from the buffered amount', () => {
    render(<LinearProgress label="Streaming inspection video" variant="buffer" value={30} valueBuffer={70} />)
    const progress = screen.getByRole('progressbar', { name: 'Streaming inspection video' })
    expect(progress).toHaveAttribute('aria-valuenow', '30')
    expect(progress.querySelector('.MuiLinearProgress-bar2')).toHaveStyle({ transform: 'translateX(-30%)' })
  })
})

describe('Row and Column', () => {
  it('lays out fixed spans in a full-width 12-column row that wraps', () => {
    const { container } = render(<Row spacing={2}>
      <Column span={8}>Maintenance</Column>
      <Column span={4}>Notices</Column>
      <Column>Upcoming visits</Column>
    </Row>)

    const row = container.firstElementChild
    expect(row).toHaveStyle({ display: 'flex', flexWrap: 'wrap', width: '100%' })
    expect(getComputedStyle(row as Element).getPropertyValue('--Grid-columns')).toBe('12')
    expect(screen.getByText('Maintenance')).toHaveClass('MuiGrid-grid-xs-8')
    expect(screen.getByText('Notices')).toHaveClass('MuiGrid-grid-xs-4')
    expect(screen.getByText('Upcoming visits')).toHaveClass('MuiGrid-grid-xs-12')
  })

  it('uses the full span below the first supplied breakpoint', () => {
    render(<Row>
      <Column span={{ sm: 6, md: 4 }}>Responsive</Column>
      <Column span={{ xs: 6, md: 8 }}>Explicit mobile span</Column>
    </Row>)

    expect(screen.getByText('Responsive')).toHaveClass('MuiGrid-grid-xs-12', 'MuiGrid-grid-sm-6', 'MuiGrid-grid-md-4')
    expect(screen.getByText('Explicit mobile span')).toHaveClass('MuiGrid-grid-xs-6', 'MuiGrid-grid-md-8')
  })
})
