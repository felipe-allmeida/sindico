import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Done, useDone } from '../Done'

describe('useDone', () => {
  afterEach(() => vi.useRealTimers())

  function Saver() {
    const [done, setDone] = useDone(3000)
    return <><button type="button" onClick={() => setDone('Salvo')}>Salvar</button>{done && <Done>{done}</Done>}</>
  }

  it('says that it worked and leaves by itself', () => {
    vi.useFakeTimers()
    render(<Saver />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    act(() => screen.getByRole('button', { name: 'Salvar' }).click())
    expect(screen.getByRole('status')).toHaveTextContent('Salvo')
    act(() => { vi.advanceTimersByTime(2999) })
    expect(screen.getByRole('status')).toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(1) })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
