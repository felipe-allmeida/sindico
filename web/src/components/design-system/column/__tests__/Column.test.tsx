import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Row } from '../../row/Row'
import { Column } from '../Column'

describe('Column', () => {
  it('uses the full span below the first supplied breakpoint', () => {
    render(<Row>
      <Column sm={12} md={8} lg={6}>Responsive</Column>
      <Column xs={6} md={8} xl={4}>Explicit mobile span</Column>
    </Row>)

    expect(screen.getByText('Responsive')).toHaveClass(
      'MuiGrid-grid-xs-12', 'MuiGrid-grid-sm-12', 'MuiGrid-grid-md-8', 'MuiGrid-grid-lg-6',
    )
    expect(screen.getByText('Explicit mobile span')).toHaveClass('MuiGrid-grid-xs-6', 'MuiGrid-grid-md-8', 'MuiGrid-grid-xl-4')
  })
})
