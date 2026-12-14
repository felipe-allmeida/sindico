import { Component, type ErrorInfo, type ReactNode } from 'react'

export type ErrorBoundaryProps = {
  /** What to show when what is inside fails to draw. `retry` draws it again. */
  fallback: (retry: () => void) => ReactNode
  /** When this value changes, a failure shown is forgotten and what is inside is drawn again (for example, the address of the screen). */
  resetKey?: unknown
  children: ReactNode
}

type ErrorBoundaryState = { failed: boolean; key: unknown }

/**
 * Keeps a failure while drawing from taking the whole site down: what is inside is replaced by the fallback.
 * @remarks React only lets a class do this. A failure in an event or in a request is not caught here; requests show their own errors.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failed: false, key: this.props.resetKey }

  static getDerivedStateFromError(): Partial<ErrorBoundaryState> {
    return { failed: true }
  }

  static getDerivedStateFromProps(props: ErrorBoundaryProps, state: ErrorBoundaryState): Partial<ErrorBoundaryState> | null {
    return Object.is(props.resetKey, state.key) ? null : { failed: false, key: props.resetKey }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack)
  }

  retry = () => this.setState({ failed: false })

  render() {
    return this.state.failed ? this.props.fallback(this.retry) : this.props.children
  }
}
