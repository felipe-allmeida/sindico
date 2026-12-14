import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Column } from '../../column/Column'
import { Row } from '../Row'

describe('Row', () => {
  it('lays out fixed spans in a full-width 12-column row that wraps', () => {
    const { container } = render(<Row spacing={2}>
      <Column xs={8}>Maintenance</Column>
      <Column xs={4}>Notices</Column>
      <Column>Upcoming visits</Column>
    </Row>)

    const row = container.firstElementChild
    expect(row).toHaveStyle({ display: 'flex', flexWrap: 'wrap', width: '100%' })
    expect(getComputedStyle(row as Element).getPropertyValue('--Grid-columns')).toBe('12')
    expect(screen.getByText('Maintenance')).toHaveClass('MuiGrid-grid-xs-8')
    expect(screen.getByText('Notices')).toHaveClass('MuiGrid-grid-xs-4')
    expect(screen.getByText('Upcoming visits')).toHaveClass('MuiGrid-grid-xs-12')
  })
})
