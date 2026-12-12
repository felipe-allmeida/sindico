import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useAnswerFromDocument, useDocuments, useRemoveDocument, useUploadDocument } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type BuildingDocument, type DocumentCategory } from '../../api/types'
import { useCurrentUser } from '../../app/me'
import { FileField } from '../../components/features/files/FileField'
import { FileLink } from '../../components/features/files/FileLink'
import { Button } from '../../components/base/Button'
import { Card } from '../../components/base/Card'
import { ErrorNote } from '../../components/base/ErrorNote'
import { Field } from '../../components/base/Field'
import { Loading } from '../../components/base/Loading'
import { PageHeader } from '../../components/composed/PageHeader'
import { List, ListItem } from '../../components/base/List'
import { Input } from '../../components/base/Input'
import { Select } from '../../components/base/Select'
import { Checkbox } from '../../components/base/Checkbox'
import { EmptyState } from '../../components/composed/EmptyState'
import { Confirm } from '../../components/composed/Confirm'
import { fullDate, todayISO } from '../../lib/dates'
import { documentCategories, documentCategoryLabel, fileSize } from '../../lib/labels'
import { newDocumentSchema, type NewDocumentForm } from '../../lib/schemas'

export function DocumentsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.BuildingWrite)
  const [adding, setAdding] = useState(false)
  const documents = useDocuments()
  const groups = documentCategories
    .map((category) => ({ category, items: (documents.data ?? []).filter((d) => d.category === category) }))
    .filter((group) => group.items.length > 0)

  return (
    <div className="flex max-w-reading flex-col gap-5">
      <PageHeader title={t('Documents')} description={t('Minutes, convention, house rules, permits and contracts of the building.')}>
      {writes && !adding && <Button onClick={() => setAdding(true)}>{t('Add document')}</Button>}
      </PageHeader>

      {adding && <NewDocument onClose={() => setAdding(false)} />}

      {documents.isPending && <Loading />}
      {documents.isError && <ErrorNote>{errorMessage(documents.error)}</ErrorNote>}
      {documents.data?.length === 0 && <EmptyState>{t('No documents yet.')}</EmptyState>}
      {groups.map(({ category, items }) => (
        <Card key={category} title={documentCategoryLabel(category)}>
          <List>
            {items.map((document) => <DocumentRow key={document.id} document={document} writes={writes} />)}
          </List>
        </Card>
      ))}
    </div>
  )
}

function DocumentRow({ document, writes }: { document: BuildingDocument; writes: boolean }) {
  const { t } = useTranslation()
  const remove = useRemoveDocument()
  const answer = useAnswerFromDocument()
  const reading = !document.useInAnswers ? null
    : document.reading === 'Ready' ? { tone: 'text-good', text: t('The assistant answers residents from this document.') }
    : document.reading === 'Failed' ? { tone: 'text-danger', text: t('The text of this document could not be read.') }
    : { tone: 'text-muted', text: t('Reading the text of the document. A long scanned document takes a few minutes.') }

  return (
    <ListItem className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="min-w-0 flex-1 basis-56">
          <FileLink path={`/building/documents/${document.id}/file`}>{document.title}</FileLink>
        </span>
        <span className="whitespace-nowrap text-caption text-muted">
          {t('{{type}}, {{size}}, added on {{date}}', {
            type: document.contentType === 'application/pdf' ? 'PDF' : t('Image'),
            size: fileSize(document.size),
            date: fullDate(todayISO(new Date(document.uploadedAt))),
          })}
        </span>
      </div>
      {writes && reading && <p className={`text-small ${reading.tone}`}>{reading.text}</p>}
      {remove.isError && <ErrorNote>{errorMessage(remove.error)}</ErrorNote>}
      {answer.isError && <ErrorNote>{errorMessage(answer.error)}</ErrorNote>}
      {writes && (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {(!document.useInAnswers || document.reading === 'Failed') && (
            <button type="button" disabled={answer.isPending} onClick={() => answer.mutate({ id: document.id, use: true })}
              className="text-small text-muted underline underline-offset-4">
              {document.useInAnswers ? t('Try to read it again') : t('Let the assistant answer from it')}
            </button>
          )}
          {document.useInAnswers && (
            <button type="button" disabled={answer.isPending} onClick={() => answer.mutate({ id: document.id, use: false })}
              className="text-small text-muted underline underline-offset-4">{t('Stop answering from it')}</button>
          )}
          <Confirm as="link" label={t('Remove')} name={t('Remove {{title}}', { title: document.title })}
            question={t('Residents will stop seeing this document.')} yes={t('Remove document')}
            pending={remove.isPending} onConfirm={() => remove.mutate(document.id)} />
        </div>
      )}
    </ListItem>
  )
}

function NewDocument({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const upload = useUploadDocument()
  const [file, setFile] = useState<File | null>(null)
  const [missing, setMissing] = useState(false)
  const [useInAnswers, setUseInAnswers] = useState(true)
  const form = useForm<NewDocumentForm>({ resolver: zodResolver(newDocumentSchema), defaultValues: { title: '', category: 'Minutes' } })
  const errors = form.formState.errors

  const send = form.handleSubmit(async (values) => {
    if (!file) return
    const ok = await upload.mutateAsync({ file, title: values.title, category: values.category as DocumentCategory, useInAnswers }).then(() => true, () => false)
    if (ok) onClose()
  })

  function submit(event: React.FormEvent) {
    setMissing(!file)
    void send(event)
  }

  return (
    <Card title={t('Add document')}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_240px]">
          <Field label={t('Title')} htmlFor="document-title" error={errors.title?.message}>
            <Input id="document-title" aria-invalid={!!errors.title} {...form.register('title')} />
          </Field>
          <Field label={t('Category')} htmlFor="document-category">
            <Select id="document-category" {...form.register('category')}>
              {documentCategories.map((c) => <option key={c} value={c}>{documentCategoryLabel(c)}</option>)}
            </Select>
          </Field>
        </div>
        <Field label={t('File')} htmlFor="document-file" error={missing ? t('Choose a file.') : undefined} hint={t('PDF or photo, up to 60 MB.')}>
          <FileField id="document-file" onChange={(chosen) => { setFile(chosen); setMissing(false) }} />
        </Field>
        <div className="flex flex-col gap-1">
          <Checkbox className="font-semibold" checked={useInAnswers} onChange={(event) => setUseInAnswers(event.target.checked)}>
            {t('The WhatsApp assistant may answer residents from this document')}
          </Checkbox>
          <p className="text-small text-muted">{t('The text is read once, by artificial intelligence, including scanned pages. Leave it off for documents with personal data.')}</p>
        </div>
        {upload.isError && <ErrorNote>{errorMessage(upload.error)}</ErrorNote>}
        <div className="flex gap-2">
          <Button type="submit" disabled={upload.isPending}>{upload.isPending ? t('Sending…') : t('Add document')}</Button>
          <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
        </div>
      </form>
    </Card>
  )
}
