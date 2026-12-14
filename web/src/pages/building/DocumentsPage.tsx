import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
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
    <Stack sx={{ maxWidth: 820, gap: 2.5 }}>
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
    </Stack>
  )
}

function DocumentRow({ document, writes }: { document: BuildingDocument; writes: boolean }) {
  const { t } = useTranslation()
  const remove = useRemoveDocument()
  const answer = useAnswerFromDocument()
  const reading = !document.useInAnswers ? null
    : document.reading === 'Ready' ? { tone: 'success.main', text: t('The assistant answers residents from this document.') }
    : document.reading === 'Failed' ? { tone: 'error.main', text: t('The text of this document could not be read.') }
    : { tone: 'text.secondary', text: t('Reading the text of the document. A long scanned document takes a few minutes.') }

  return (
    <ListItem sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 2, rowGap: 0.5 }}>
        <Box component="span" sx={{ minWidth: 0, flex: '1 1 224px' }}>
          <FileLink path={`/building/documents/${document.id}/file`}>{document.title}</FileLink>
        </Box>
        <Typography variant="caption" component="span" sx={{ whiteSpace: 'nowrap', color: 'text.secondary' }}>
          {t('{{type}}, {{size}}, added on {{date}}', {
            type: document.contentType === 'application/pdf' ? 'PDF' : t('Image'),
            size: fileSize(document.size),
            date: fullDate(todayISO(new Date(document.uploadedAt))),
          })}
        </Typography>
      </Box>
      {writes && reading && <Typography variant="body2" sx={{ color: reading.tone }}>{reading.text}</Typography>}
      {remove.isError && <ErrorNote>{errorMessage(remove.error)}</ErrorNote>}
      {answer.isError && <ErrorNote>{errorMessage(answer.error)}</ErrorNote>}
      {writes && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5 }}>
          {(!document.useInAnswers || document.reading === 'Failed') && (
            <Link component="button" type="button" variant="body2" disabled={answer.isPending} onClick={() => answer.mutate({ id: document.id, use: true })}
              sx={smallLink}>
              {document.useInAnswers ? t('Try to read it again') : t('Let the assistant answer from it')}
            </Link>
          )}
          {document.useInAnswers && (
            <Link component="button" type="button" variant="body2" disabled={answer.isPending} onClick={() => answer.mutate({ id: document.id, use: false })}
              sx={smallLink}>{t('Stop answering from it')}</Link>
          )}
          <Confirm as="link" label={t('Remove')} name={t('Remove {{title}}', { title: document.title })}
            question={t('Residents will stop seeing this document.')} yes={t('Remove document')}
            pending={remove.isPending} onConfirm={() => remove.mutate(document.id)} />
        </Box>
      )}
    </ListItem>
  )
}

/** A small action under a document: underlined, in the muted colour. */
const smallLink = { color: 'text.secondary', textUnderlineOffset: 4, '&:disabled': { cursor: 'default' } } as const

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
      <Stack component="form" onSubmit={submit} noValidate sx={{ gap: 2 }}>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: 'minmax(0, 1fr) 240px' } }}>
          <Field label={t('Title')} htmlFor="document-title" error={errors.title?.message}>
            <Input id="document-title" aria-invalid={!!errors.title} {...form.register('title')} />
          </Field>
          <Field label={t('Category')} htmlFor="document-category">
            <Select id="document-category" {...form.register('category')}>
              {documentCategories.map((c) => <option key={c} value={c}>{documentCategoryLabel(c)}</option>)}
            </Select>
          </Field>
        </Box>
        <Field label={t('File')} htmlFor="document-file" error={missing ? t('Choose a file.') : undefined} hint={t('PDF or photo, up to 60 MB.')}>
          <FileField id="document-file" onChange={(chosen) => { setFile(chosen); setMissing(false) }} />
        </Field>
        <Stack sx={{ gap: 0.5 }}>
          <Checkbox sx={{ fontWeight: 600 }} checked={useInAnswers} onChange={(event) => setUseInAnswers(event.target.checked)}>
            {t('The WhatsApp assistant may answer residents from this document')}
          </Checkbox>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('The text is read once, by artificial intelligence, including scanned pages. Leave it off for documents with personal data.')}</Typography>
        </Stack>
        {upload.isError && <ErrorNote>{errorMessage(upload.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button type="submit" disabled={upload.isPending}>{upload.isPending ? t('Sending…') : t('Add document')}</Button>
          <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Stack>
    </Card>
  )
}
