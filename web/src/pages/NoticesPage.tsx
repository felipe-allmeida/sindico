import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useNotices, usePublishNotice, useWithdrawNotice } from '../api/queries'
import { errorMessage } from '../api/client'
import { Permission, type Notice } from '../api/types'
import { useCurrentUser } from '../app/me'
import { Button, Card, ErrorNote, Field, Loading, inputClass } from '../components/ui'
import { whenLabel } from '../lib/dates'
import { newNoticeSchema, type NewNoticeForm } from '../lib/schemas'

export function NoticesPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.BuildingWrite)
  const [writing, setWriting] = useState(false)
  const notices = useNotices()

  return (
    <div className="flex max-w-[820px] flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[32px] leading-tight">{t('Notices')}</h1>
          <p className="text-muted">{t('What the management team has to tell the whole building.')}</p>
        </div>
        {writes && !writing && <Button onClick={() => setWriting(true)}>{t('Write notice')}</Button>}
      </header>

      {writing && <NewNotice onClose={() => setWriting(false)} />}

      {notices.isPending && <Loading />}
      {notices.isError && <ErrorNote>{errorMessage(notices.error)}</ErrorNote>}
      {notices.data?.length === 0 && <p className="text-muted">{t('No notices at the moment.')}</p>}
      {notices.data?.map((notice) => <NoticeCard key={notice.id} notice={notice} writes={writes} />)}
    </div>
  )
}

function NoticeCard({ notice, writes }: { notice: Notice; writes: boolean }) {
  const { t } = useTranslation()
  const withdraw = useWithdrawNotice()
  const [confirming, setConfirming] = useState(false)

  return (
    <Card>
      <article className="flex flex-col gap-2">
        <h2 className="text-[19px] font-bold leading-snug">{notice.title}</h2>
        <p className="text-[13.5px] text-muted">{t('Published {{when}}', { when: whenLabel(notice.publishedAt) })}</p>
        <p className="whitespace-pre-wrap break-words">{notice.body}</p>
        {withdraw.isError && <ErrorNote>{errorMessage(withdraw.error)}</ErrorNote>}
        {writes && !confirming && (
          <div><button type="button" onClick={() => setConfirming(true)} className="text-[14px] text-muted underline underline-offset-4">{t('Withdraw notice')}</button></div>
        )}
        {writes && confirming && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[14px] text-muted">{t('Residents will stop seeing this notice.')}</span>
            <Button variant="danger" disabled={withdraw.isPending} onClick={() => withdraw.mutate(notice.id)}>{t('Withdraw')}</Button>
            <Button variant="ghost" onClick={() => setConfirming(false)}>{t('Keep it')}</Button>
          </div>
        )}
      </article>
    </Card>
  )
}

function NewNotice({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const publish = usePublishNotice()
  const form = useForm<NewNoticeForm>({ resolver: zodResolver(newNoticeSchema), defaultValues: { title: '', body: '' } })
  const errors = form.formState.errors

  const submit = form.handleSubmit(async (values) => {
    const ok = await publish.mutateAsync(values).then(() => true, () => false)
    if (ok) onClose()
  })

  return (
    <Card title={t('Write notice')}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label={t('Title')} htmlFor="notice-title" error={errors.title?.message}>
          <input id="notice-title" className={inputClass} aria-invalid={!!errors.title} {...form.register('title')} />
        </Field>
        <Field label={t('Notice')} htmlFor="notice-body" error={errors.body?.message}
          hint={t('A notice cannot be edited after it is published, only withdrawn.')}>
          <textarea id="notice-body" rows={5} className={inputClass} aria-invalid={!!errors.body} {...form.register('body')} />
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
