import { Children, type ReactElement, type ReactNode } from 'react'
import { Column } from '../../design-system/column/Column'
import { Row } from '../../design-system/row/Row'

type CommitmentsProps = {
  children: ReactNode
}

/** The commitments side by side on a wide screen, one under the other on a narrow one. */
export function Commitments({ children }: CommitmentsProps): ReactElement {
  return (
    <Row spacing={1.5}>
      {Children.map(children, (child) => child === null ? null : <Column lg={4} stretch>{child}</Column>)}
    </Row>
  )
}
