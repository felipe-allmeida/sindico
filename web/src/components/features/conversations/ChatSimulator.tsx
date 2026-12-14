import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import { useSimulateChat } from '../../../api/queries'
import { visuallyHidden } from '../../../theme/theme'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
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
      <Typography variant="body2" sx={{ mb: 2, color: 'text.secondary' }}>
        {t('Write as if you were a person on WhatsApp. Nothing is sent to Meta, but what you do is real: a request opened here is opened in the building.')}
      </Typography>
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Field label={t('Phone of the person')} htmlFor="sim-phone" hint={t('The phone registered for the person in the building.')}>
          <Input id="sim-phone" type="tel" inputMode="tel" autoComplete="off" value={phone}
            onChange={(e) => { setPhone(e.target.value); setLines([]) }} />
        </Field>
        {lines.length > 0 && (
          <Box component="ol" aria-label={t('Conversation')}
            sx={{ listStyle: 'none', m: 0, display: 'flex', flexDirection: 'column', gap: 1, borderRadius: 1.5, border: 1, borderColor: 'divider', p: 1.5 }}>
            {lines.map((line) => (
              <Typography component="li" variant="body2" key={line.id}
                sx={[
                  { maxWidth: '85%', whiteSpace: 'pre-line', borderRadius: 1.5, px: 1.5, py: 1 },
                  line.from === 'person'
                    ? { alignSelf: 'flex-end', bgcolor: 'primary.soft' }
                    : { alignSelf: 'flex-start', border: 1, borderColor: 'divider', bgcolor: 'background.paper' },
                ]}>
                <Box component="span" sx={visuallyHidden}>{line.from === 'person' ? t('Person:') : t('Service:')} </Box>
                {line.text}
              </Typography>
            ))}
          </Box>
        )}
        {send.isError && <ErrorNote>{errorMessage(send.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Box component="label" htmlFor="sim-text" sx={visuallyHidden}>{t('Message')}</Box>
          <Input id="sim-text" autoComplete="off" sx={{ flex: 1 }} placeholder={t('Message')} value={text} onChange={(e) => setText(e.target.value)} />
          <Button variant="contained" type="submit" fullWidth={false} disabled={!ready}>{t('Send')}</Button>
        </Box>
      </Box>
    </Card>
  )
}
