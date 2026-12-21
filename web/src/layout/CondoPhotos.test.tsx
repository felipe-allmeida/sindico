import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CondoPhotos } from './CondoPhotos'
import { condoPhotos } from './signInPhotos'

const layers = () => [...screen.getByTestId('condo-photos').children].map((layer) => ({
  src: layer.querySelector('img')!.getAttribute('src'), visible: getComputedStyle(layer).visibility !== 'hidden',
}))
const large = (at: number) => condoPhotos[at % condoPhotos.length]!.large

describe('CondoPhotos', () => {
  it('starts at a photo drawn at random and fetches the next one out of sight', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    render(<CondoPhotos turn={0} />)
    expect(layers()).toEqual([{ src: large(2), visible: true }, { src: large(3), visible: false }])
  })

  it('on each turn brings the next photo over the one before, and back to the first after the last', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99)
    const { rerender } = render(<CondoPhotos turn={0} />)
    rerender(<CondoPhotos turn={1} />)
    expect(layers()).toEqual([{ src: large(4), visible: true }, { src: large(0), visible: true }, { src: large(1), visible: false }])
  })

  it('on a phone (still) fetches one photo alone', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    render(<CondoPhotos turn={0} still />)
    expect(layers()).toEqual([{ src: large(0), visible: true }])
  })

  it('only decorates: a screen reader finds no image', () => {
    render(<CondoPhotos turn={0} />)
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })
})
