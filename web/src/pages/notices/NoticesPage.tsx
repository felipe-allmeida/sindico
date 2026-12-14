import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState, type ChangeEvent } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { useNotices, usePublishNotice } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Notice, type NoticeDelivery } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Field } from '../../components/design-system/field/Field'
import { Loading } from '../../components/design-system/loading/Loading'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Input } from '../../components/design-system/input/Input'
import { Textarea } from '../../components/design-system/textarea/Textarea'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { FileLink } from '../../components/features/files/FileLink'
import { acceptedFiles } from '../../components/features/files/FileField'
import { whenLabel } from '../../lib/dates'
import { newNoticeSchema, type NewNoticeForm } from '../../lib/schemas'

export function NoticesPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.BuildingWrite)
  const [writing, setWriting] = useState(false)
  const notices = useNotices()

  return (
    <Stack sx={{ maxWidth: 820, gap: 2.5 }}>
      <PageHeader title={t('Notices')} description={t('What the management team has to tell the whole building.')}>
      {writes && !writing && <Button variant="contained" onClick={() => setWriting(true)}>{t('Write notice')}</Button>}
      </PageHeader>

      {writing && <NewNotice onClose={() => setWriting(false)} />}

      {notices.isPending && <Loading />}
      {notices.isError && <ErrorNote>{errorMessage(notices.error)}</ErrorNote>}
      {notices.data?.length === 0 && <EmptyState>{t('No notices at the moment.')}</EmptyState>}
      {notices.data?.map((notice) => <NoticeCard key={notice.id} notice={notice} writes={writes} />)}
    </Stack>
  )
}

function NoticeCard({ notice, writes }: { notice: Notice; writes: boolean }) {
  const { t } = useTranslation()

  return (
    <Card>
      <Stack component="article" sx={{ gap: 1 }}>
        <Typography variant="title" component="h2" sx={{ lineHeight: 1.375 }}>{notice.title}</Typography>
        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{t('Published {{when}}', { when: whenLabel(notice.publishedAt) })}</Typography>
        <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{notice.body}</Typography>
        {!!notice.attachments?.length && (
          <Box component="ul" aria-label={t('Files of the notice')} sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            {notice.attachments.map((file) => (
              <li key={file.id}><FileLink path={`/building/notices/${notice.id}/attachments/${file.id}/file`}>{file.fileName}</FileLink></li>
            ))}
          </Box>
        )}
        {writes && notice.delivery && <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{deliveryLabel(notice.delivery, t)}</Typography>}
      </Stack>
    </Card>
  )
}

/** The most files one notice takes, the same limit the API applies. */
const maxFiles = 5

/** A field of files: its button a rounded outline, then the names of the files chosen. */
const fileInput = {
  display: 'block', width: '100%', typography: 'body2', color: 'text.secondary',
  '&::file-selector-button': {
    font: 'inherit', fontWeight: 600, color: 'text.primary', bgcolor: 'background.paper', cursor: 'pointer',
    mr: 1.5, px: 1.5, py: 0.75, borderRadius: 999, border: 1, borderColor: 'divider',
  },
} as const

/** How the sending by WhatsApp went, in one line. Parts with nobody are left out. */
function deliveryLabel(delivery: NoticeDelivery, t: TFunction): string {
  const parts = [
    t('WhatsApp: {{count}} received', { count: delivery.sent }),
    delivery.waiting > 0 ? t('{{count}} receive when they next write', { count: delivery.waiting }) : '',
    delivery.failed > 0 ? t('{{count}} failed', { count: delivery.failed }) : '',
    delivery.noPhone > 0 ? t('{{count}} without a phone', { count: delivery.noPhone }) : '',
  ]
  return parts.filter(Boolean).join(' · ')
}

function NewNotice({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const publish = usePublishNotice()
  const [files, setFiles] = useState<File[]>([])
  const tooMany = files.length > maxFiles
  const form = useForm<NewNoticeForm>({ resolver: zodResolver(newNoticeSchema), defaultValues: { title: '', body: '' } })
  const errors = form.formState.errors

  const submit = form.handleSubmit(async (values) => {
    if (tooMany) return
    const ok = await publish.mutateAsync({ ...values, files }).then(() => true, () => false)
    if (ok) onClose()
  })

  return (
    <Card title={t('Write notice')}>
      <Stack component="form" onSubmit={submit} noValidate sx={{ gap: 2 }}>
        <Field label={t('Title')} htmlFor="notice-title" error={errors.title?.message}>
          <Input id="notice-title" aria-invalid={!!errors.title} {...form.register('title')} />
        </Field>
        <Field label={t('Notice')} htmlFor="notice-body" error={errors.body?.message}
          hint={t('A notice cannot be edited after it is published.')}>
          <Textarea id="notice-body" rows={5} aria-invalid={!!errors.body} {...form.register('body')} />
        </Field>
        <Field label={t('Files (optional)')} htmlFor="notice-files" error={tooMany ? t('A notice takes at most 5 files.') : undefined}
          hint={t('Photos or PDF documents, up to 5. They go with the notice on WhatsApp.')}>
          <Box component="input" id="notice-files" type="file" multiple accept={acceptedFiles}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setFiles([...(e.target.files ?? [])])} sx={fileInput} />
        </Field>
        {publish.isError && <ErrorNote>{errorMessage(publish.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={publish.isPending}>{t('Publish to the building')}</Button>
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Stack>
    </Card>
  )
}
