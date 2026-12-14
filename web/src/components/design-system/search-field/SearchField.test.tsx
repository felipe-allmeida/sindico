import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { SearchField } from './SearchField'

function Search() {
  const [value, setValue] = useState('')
  return <><SearchField label="Buscar unidade" value={value} onChange={setValue} /><output>{value}</output></>
}

describe('SearchField', () => {
  it('gives what is typed to the list, and the cross empties it', async () => {
    const user = userEvent.setup()
    render(<Search />)
    expect(screen.queryByRole('button', { name: 'Limpar a busca' })).not.toBeInTheDocument()
    await user.type(screen.getByRole('searchbox', { name: 'Buscar unidade' }), '101')
    expect(screen.getByText('101', { selector: 'output' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Limpar a busca' }))
    expect(screen.getByRole('searchbox', { name: 'Buscar unidade' })).toHaveValue('')
  })
})
