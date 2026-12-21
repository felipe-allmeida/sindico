import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WhatsappConversation } from '../WhatsappConversation'
import {
  documentsAssistantTypingDuration, documentsStartDelay, documentsUserTypingDuration,
  ticketStartDelay, ticketTypingDuration, WhatsAppExamples,
} from './WhatsAppSection'

const typingLabel = 'Assistente virtual digitando'
const draftText = 'documento do regimento'

function advanceTime(milliseconds: number): void {
  act(() => vi.advanceTimersByTime(milliseconds))
}

describe('WhatsApp examples', () => {
  beforeEach(() => vi.useFakeTimers())

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it.each([false, true])('sends messages in order with loop=%s', (loop) => {
    render(<WhatsappConversation title="Example" loop={loop} messages={[
      { sender: 'User', message: 'Hello', time: '10:00' },
      { sender: 'Other', message: 'Good morning', time: '10:01' },
    ]} />)
    const log = within(screen.getByRole('log', { name: 'Example' }))

    const draft = screen.getByText('H', { exact: true })
    advanceTime(1499)
    expect(draft).toHaveTextContent('Hello')
    expect(log.getByText('Hello')).not.toBeVisible()
    expect(log.queryByRole('img', { name: typingLabel })).not.toBeInTheDocument()

    advanceTime(1)
    expect(log.getByText('Hello')).toBeVisible()
    expect(log.getByText('10:00')).toBeInTheDocument()
    expect(log.getByRole('img', { name: typingLabel }).children).toHaveLength(3)
    advanceTime(999)
    expect(log.getByText('Good morning')).not.toBeVisible()
    advanceTime(1)
    expect(log.queryByRole('img', { name: typingLabel })).not.toBeInTheDocument()
    expect(log.getByText('Good morning')).toBeVisible()

    advanceTime(1000)
    if (loop) {
      expect(screen.getByText('H', { exact: true })).toBeInTheDocument()
      expect(log.getByText('Hello')).not.toBeVisible()
      expect(log.getByText('Good morning')).not.toBeVisible()
    } else {
      expect(log.getByText('Hello')).toBeVisible()
      expect(log.getByText('Good morning')).toBeVisible()
    }
  })

  it('waits after the request reply, types the resident message and then sends it automatically', () => {
    let enterView: () => void
    vi.stubGlobal('IntersectionObserver', class {
      constructor(onIntersection: (entries: { intersectionRatio: number }[]) => void) {
        enterView = () => onIntersection([{ intersectionRatio: 0.5 }])
      }
      observe(): void {}
      disconnect(): void {}
    })
    render(<WhatsAppExamples />)
    const requestLog = screen.getByRole('log', { name: 'Abrir chamado' })
    const documentLog = screen.getByRole('log', { name: 'Dúvida respondida pelos documentos' })
    const requestChat = within(requestLog)
    const documentChat = within(documentLog)
    const documentExample = within(documentLog.closest('figure')!)

    expect(requestChat.getByText(/Chamado aberto/)).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    const composerIcons = ['SentimentSatisfiedAltOutlinedIcon', 'AttachFileOutlinedIcon', 'CameraAltOutlinedIcon', 'SendIcon']
    for (const icon of composerIcons) {
      const decoration = documentExample.getByTestId(icon)
      expect(decoration).toHaveAttribute('aria-hidden', 'true')
      fireEvent.click(decoration)
    }
    act(() => vi.runOnlyPendingTimers())
    expect(requestChat.queryByRole('img', { name: typingLabel })).not.toBeInTheDocument()
    expect(requestChat.getByText(/A equipe respondeu/)).not.toBeVisible()
    expect(documentChat.getByText(draftText)).not.toBeVisible()

    act(() => enterView())
    expect(requestChat.queryByRole('img', { name: typingLabel })).not.toBeInTheDocument()

    advanceTime(ticketStartDelay)
    expect(requestChat.getByRole('img', { name: typingLabel }).children).toHaveLength(3)
    expect(requestChat.getByText(/A equipe respondeu/)).not.toBeVisible()
    expect(documentChat.getByText(draftText)).not.toBeVisible()

    advanceTime(ticketTypingDuration)
    expect(requestChat.queryByRole('img', { name: typingLabel })).not.toBeInTheDocument()
    expect(requestChat.getByText(/A equipe respondeu o seu chamado 1042/)).toBeVisible()
    expect(documentExample.queryByText('d', { exact: true })).not.toBeInTheDocument()
    expect(documentChat.getByText(draftText)).not.toBeVisible()
    expect(documentChat.queryByRole('img', { name: typingLabel })).not.toBeInTheDocument()
    expect(documentChat.getByText('Regimento interno.pdf')).not.toBeVisible()

    advanceTime(documentsStartDelay)
    const draft = documentExample.getByText('d', { exact: true })
    const halfway = Math.floor(documentsUserTypingDuration / 2)
    advanceTime(halfway)
    const partialDraft = draft.textContent ?? ''
    expect(partialDraft.length).toBeGreaterThan(1)
    expect(partialDraft.length).toBeLessThan(draftText.length)
    expect(draftText.startsWith(partialDraft)).toBe(true)

    advanceTime(documentsUserTypingDuration - halfway - 1)
    expect(draft).toHaveTextContent(draftText)
    expect(documentChat.getByText(draftText)).not.toBeVisible()
    expect(documentChat.queryByRole('img', { name: typingLabel })).not.toBeInTheDocument()

    advanceTime(1)
    expect(draft).toBeEmptyDOMElement()
    expect(documentChat.getByText(draftText)).toBeVisible()
    expect(documentChat.getByRole('img', { name: typingLabel })).toBeInTheDocument()
    expect(documentChat.getByText('Regimento interno.pdf')).not.toBeVisible()

    advanceTime(documentsAssistantTypingDuration)
    expect(documentChat.queryByRole('img', { name: typingLabel })).not.toBeInTheDocument()
    expect(documentChat.getByText('Regimento interno.pdf')).toBeVisible()
    expect(documentChat.getAllByText(draftText)).toHaveLength(1)
  })

  it('starts the document example without waiting for the request on mobile', () => {
    const matchMedia = window.matchMedia
    vi.stubGlobal('matchMedia', (query: string) => ({ ...matchMedia(query), matches: true }))
    vi.stubGlobal('IntersectionObserver', undefined)

    render(<WhatsAppExamples />)
    const documentLog = screen.getByRole('log', { name: 'Dúvida respondida pelos documentos' })
    const documentExample = within(documentLog.closest('figure')!)

    expect(documentExample.queryByText('d', { exact: true })).not.toBeInTheDocument()
    advanceTime(documentsStartDelay)
    expect(documentExample.getByText('d', { exact: true })).toBeInTheDocument()

    advanceTime(documentsUserTypingDuration)
    expect(within(documentLog).getByRole('img', { name: typingLabel })).toBeInTheDocument()
    advanceTime(documentsAssistantTypingDuration)
    expect(within(documentLog).getByText('Regimento interno.pdf')).toBeVisible()
  })
})
