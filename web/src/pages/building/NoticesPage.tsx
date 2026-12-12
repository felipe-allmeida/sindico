import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { useNotices, usePublishNotice } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Notice, type NoticeDelivery } from '../../api/types'
import { useCurrentUser } from '../../app/me'
import { Button } from '../../components/base/Button'
import { Card } from '../../components/base/Card'
import { ErrorNote } from '../../components/base/ErrorNote'
import { Field } from '../../components/base/Field'
import { Loading } from '../../components/base/Loading'
import { PageHeader } from '../../components/composed/PageHeader'
import { Input } from '../../components/base/Input'
import { Textarea } from '../../components/base/Textarea'
import { EmptyState } from '../../components/composed/EmptyState'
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
    <div className="flex max-w-reading flex-col gap-5">
      <PageHeader title={t('Notices')} description={t('What the management team has to tell the whole building.')}>
      {writes && !writing && <Button onClick={() => setWriting(true)}>{t('Write notice')}</Button>}
      </PageHeader>

      {writing && <NewNotice onClose={() => setWriting(false)} />}

      {notices.isPending && <Loading />}
      {notices.isError && <ErrorNote>{errorMessage(notices.error)}</ErrorNote>}
      {notices.data?.length === 0 && <EmptyState>{t('No notices at the moment.')}</EmptyState>}
      {notices.data?.map((notice) => <NoticeCard key={notice.id} notice={notice} writes={writes} />)}
    </div>
  )
}

function NoticeCard({ notice, writes }: { notice: Notice; writes: boolean }) {
  const { t } = useTranslation()

  return (
    <Card>
      <article className="flex flex-col gap-2">
        <h2 className="text-title font-bold leading-snug">{notice.title}</h2>
        <p className="text-caption text-muted">{t('Published {{when}}', { when: whenLabel(notice.publishedAt) })}</p>
        <p className="whitespace-pre-wrap break-words">{notice.body}</p>
        {!!notice.attachments?.length && (
          <ul className="flex flex-col gap-1" aria-label={t('Files of the notice')}>
            {notice.attachments.map((file) => (
              <li key={file.id}><FileLink path={`/building/notices/${notice.id}/attachments/${file.id}/file`}>{file.fileName}</FileLink></li>
            ))}
          </ul>
        )}
        {writes && notice.delivery && <p className="text-caption text-muted">{deliveryLabel(notice.delivery, t)}</p>}
      </article>
    </Card>
  )
}

/** The most files one notice takes, the same limit the API applies. */
const maxFiles = 5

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
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label={t('Title')} htmlFor="notice-title" error={errors.title?.message}>
          <Input id="notice-title" aria-invalid={!!errors.title} {...form.register('title')} />
        </Field>
        <Field label={t('Notice')} htmlFor="notice-body" error={errors.body?.message}
          hint={t('A notice cannot be edited after it is published.')}>
          <Textarea id="notice-body" rows={5} aria-invalid={!!errors.body} {...form.register('body')} />
        </Field>
        <Field label={t('Files (optional)')} htmlFor="notice-files" error={tooMany ? t('A notice takes at most 5 files.') : undefined}
          hint={t('Photos or PDF documents, up to 5. They go with the notice on WhatsApp.')}>
          <input id="notice-files" type="file" multiple accept={acceptedFiles} onChange={(e) => setFiles([...(e.target.files ?? [])])}
            className="block w-full text-small text-muted file:mr-3 file:rounded-full file:border file:border-line file:bg-surface file:px-3 file:py-1.5 file:font-semibold file:text-ink" />
        </Field>
        {publish.isError && <ErrorNote>{errorMessage(publish.error)}</ErrorNote>}
        <div className="flex gap-2">
          <Button type="submit" disabled={publish.isPending}>{t('Publish to the building')}</Button>
          <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
        </div>
      </form>
    </Card>
  )
}
