import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import { useSimulateChat } from '../../../api/queries'
import { Button } from '../../base/Button'
import { Card } from '../../base/Card'
import { ErrorNote } from '../../base/ErrorNote'
import { Field } from '../../base/Field'
import { Input } from '../../base/Input'
import { isPhone } from '../../../lib/phone'

interface Line {
  id: number
  from: 'person' | 'service'
  text: string
}

/** Lets the administrator talk to the service as a phone would on WhatsApp, without Meta in the middle. */
export function ChatSimulator(): ReactElement {
  const { t } = useTranslation()
  const send = useSimulateChat()
  const [phone, setPhone] = useState('')
  const [text, setText] = useState('')
  const [lines, setLines] = useState<Line[]>([])
  const ready = isPhone(phone) && text.trim().length > 0 && !send.isPending

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!ready) return
    const said = text.trim()
    const reply = await send.mutateAsync({ phone, text: said }).catch(() => null)
    if (!reply) return
    setLines((before) => [
      ...before,
      { id: before.length, from: 'person', text: said },
      ...reply.replies.map((r, i): Line => ({ id: before.length + 1 + i, from: 'service', text: r })),
    ])
    setText('')
  }

  return (
    <Card title={t('Conversation simulator')}>
      <p className="mb-4 text-small text-muted">
        {t('Write as if you were a person on WhatsApp. Nothing is sent to Meta, but what you do is real: a request opened here is opened in the building.')}
      </p>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label={t('Phone of the person')} htmlFor="sim-phone" hint={t('The phone registered for the person in the building.')}>
          <Input id="sim-phone" type="tel" inputMode="tel" autoComplete="off" value={phone}
            onChange={(e) => { setPhone(e.target.value); setLines([]) }} />
        </Field>
        {lines.length > 0 && (
          <ol aria-label={t('Conversation')} className="flex flex-col gap-2 rounded-box border border-line bg-bg p-3">
            {lines.map((line) => (
              <li key={line.id} className={`max-w-[85%] whitespace-pre-line rounded-box px-3 py-2 text-small ${line.from === 'person' ? 'self-end bg-accent-soft' : 'self-start border border-line bg-surface'}`}>
                <span className="sr-only">{line.from === 'person' ? t('Person:') : t('Service:')} </span>
                {line.text}
              </li>
            ))}
          </ol>
        )}
        {send.isError && <ErrorNote>{errorMessage(send.error)}</ErrorNote>}
        <div className="flex gap-2">
          <label htmlFor="sim-text" className="sr-only">{t('Message')}</label>
          <Input id="sim-text" autoComplete="off" className="flex-1" placeholder={t('Message')} value={text} onChange={(e) => setText(e.target.value)} />
          <Button type="submit" disabled={!ready}>{t('Send')}</Button>
        </div>
      </form>
    </Card>
  )
}
