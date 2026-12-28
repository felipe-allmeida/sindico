import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MessageBubble } from './MessageBubble'

describe('MessageBubble', () => {
  it('says who wrote the message, when and what, as an item of the conversation', () => {
    render(<ul><MessageBubble side="right" tone="accent" avatar={<span>IA</span>} author="Assistente" tag={<span>Automática</span>} when="ontem às 15:40" whenTitle="07/12 às 15:40">Acrescentei ao chamado.</MessageBubble></ul>)

    const item = screen.getByRole('listitem')
    expect(item).toHaveTextContent('Assistente')
    expect(item).toHaveTextContent('Automática')
    expect(item).toHaveTextContent('Acrescentei ao chamado.')
    expect(screen.getByText('ontem às 15:40')).toHaveAttribute('title', '07/12 às 15:40')
  })

  it('puts who asks on the left and who answers on the right', () => {
    render(<ul>
      <MessageBubble side="left" tone="muted" avatar="BR" author="Bruno" when="hoje">Oi.</MessageBubble>
      <MessageBubble side="right" tone="soft" avatar="PT" author="Paula" when="hoje">Olá.</MessageBubble>
    </ul>)

    const [left, right] = screen.getAllByRole('listitem')
    expect(left).toHaveStyle({ flexDirection: 'row' })
    expect(right).toHaveStyle({ flexDirection: 'row-reverse' })
  })
})
