import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import { useIssueAccessLink } from '../../../api/queries'
import type { Member } from '../../../api/types'
import { useCurrentUser } from '../../../app/session/me'
import { Button } from '../../design-system/button/Button'
import { Done, useDone } from '../../design-system/done/Done'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { Link } from '../../design-system/link/Link'
import { Tooltip } from '../../design-system/tooltip/Tooltip'
import { fullDate, todayISO } from '../../../lib/dates'
import { grantableRoles } from '../../../lib/labels'

/** The address of the access page of the panel with the token after the #, which never reaches the server logs. */
function addressOf(token: string): string {
  const base = import.meta.env.BASE_URL
  const url = new URL(`${base.endsWith('/') ? base : `${base}/`}access`, location.origin)
  url.hash = token
  return url.href
}

type AccessLinkProps = {
  member: Member
}

/**
 * The access link of a person, where they create their password: generated here, then copied or sent on WhatsApp.
 * @remarks Mirrors the refusals of the server: nobody generates their own link, only who could give the person's role
 * generates theirs, and a person who also belongs to another building gets none. The button then stays off and says why.
 */
export function AccessLink({ member }: AccessLinkProps): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const issue = useIssueAccessLink()
  const [copied, setCopied] = useDone()

  const refusal = member.userId === me.userId
    ? t('You create your own password on My account.')
    : !grantableRoles(me.role).includes(member.role)
      ? t("Only who can give this person's role creates their access link.")
      : member.inOtherCondos
        ? t('This person also belongs to another condo. They can sign in with Google or ask the team there for the link.')
        : null

  if (!issue.data) {
    const generate = (
      <Button variant="contained" fullWidth={false} disabled={refusal !== null || issue.isPending} onClick={() => issue.mutate(member.userId)}>
        {t('Generate access link')}
      </Button>
    )
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1.5 }}>
        {/* A button that is off takes no pointer, so the explanation sits on what wraps it. */}
        {refusal ? <Tooltip title={refusal}><Box component="span" sx={{ display: 'inline-flex' }}>{generate}</Box></Tooltip> : generate}
        {issue.isError && <ErrorNote>{errorMessage(issue.error)}</ErrorNote>}
      </Box>
    )
  }

  const link = addressOf(issue.data.token)
  const field = `access-link-${member.userId}`
  const message = t('Hi, {{name}}! Here is your link to create your password in the panel of the building: {{link}}', { name: member.name, link })
  const copy = () => navigator.clipboard.writeText(link).then(() => setCopied(t('Copied')), () => {})

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Field label={t('Access link')} htmlFor={field}>
        <Input id={field} readOnly value={link} onFocus={(event) => event.currentTarget.select()} />
      </Field>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
        <Button variant="outlined" color="inherit" fullWidth={false} onClick={() => void copy()}>{t('Copy')}</Button>
        {member.phone && (
          <Link href={`https://wa.me/${member.phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
            {t('Send on WhatsApp')}
          </Link>
        )}
        {copied && <Done>{copied}</Done>}
      </Box>
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        {t('Valid until {{date}}.', { date: fullDate(todayISO(new Date(issue.data.expiresAt))) })}
      </Typography>
    </Box>
  )
}
