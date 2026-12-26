import { session } from '../app/session/session'
import { t } from '../i18n'

/** Error returned by the API as a problem response, with the stable code in `code`. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string | null
  /** The whole problem response, for an error that carries more than its message. */
  readonly problem: Readonly<Record<string, unknown>>

  constructor(status: number, message: string, code: string | null, problem: Record<string, unknown> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.problem = problem
  }
}

const fallbackMessage: Record<number, () => string> = {
  401: () => t('Your session has ended. Sign in again.'),
  403: () => t('You do not have permission to do this.'),
  404: () => t('Not found.'),
  429: () => t('Too many attempts. Wait a few minutes and try again.'),
}

const genericMessage = () => t('Something went wrong. Try again.')

/**
 * Where the API answers. The page carries it in a meta tag that the server of the site fills in when the API
 * has an address of its own; left empty, the API is under /api of the site itself.
 */
function apiBase(): string {
  const set = document.querySelector('meta[name="sindico-api"]')?.getAttribute('content')?.trim()
  return set ? set.replace(/\/+$/, '') : '/api'
}

/**
 * Sends a request with the session and turns a problem response into an `ApiError`.
 * @remarks A 401 without an error code means the session ended on the server, so the local one is cleared; a 401 with a
 * code (a wrong password, a used link) refuses only that request and keeps the session.
 */
async function send(path: string, init: { method?: string; body?: BodyInit; json?: boolean; accept?: string }): Promise<Response> {
  const headers: Record<string, string> = { Accept: init.accept ?? 'application/json' }
  const token = session.token()
  if (token) headers.Authorization = `Bearer ${token}`
  if (init.json) headers['Content-Type'] = 'application/json'

  let response: Response
  try {
    response = await fetch(`${apiBase()}${path}`, { method: init.method ?? 'GET', headers, body: init.body })
  } catch {
    throw new ApiError(0, t('No connection to the server. Try again in a moment.'), null)
  }

  if (!response.ok) {
    const problem = (await response.json().catch(() => null)) as { title?: string; error_code?: string } | null
    // A 401 without a code is the session ending (expired or missing); one with a code refuses only this request.
    if (response.status === 401 && token && !problem?.error_code) session.clear()
    // Only errors with a code carry a translated message; framework responses (401, 404) do not.
    const translated = problem?.error_code ? problem.title : undefined
    const message = translated ?? fallbackMessage[response.status]?.() ?? genericMessage()
    throw new ApiError(response.status, message, problem?.error_code ?? null, problem ?? {})
  }

  return response
}

async function read<T>(response: Response): Promise<T> {
  if (response.status === 202 || response.status === 204) return undefined as T
  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const json = init.body !== undefined
  return read<T>(await send(path, { method: init.method, json, body: json ? JSON.stringify(init.body) : undefined }))
}

/** Sends a file as a form, with any other fields of the form, and returns what the API answers. */
export async function upload<T>(path: string, file: File, fields: Record<string, string> = {}): Promise<T> {
  const form = new FormData()
  for (const [name, value] of Object.entries(fields)) form.append(name, value)
  form.append('file', file, file.name)
  return read<T>(await send(path, { method: 'POST', body: form }))
}

/**
 * Sends a form with text fields and any number of files under one field name, and returns what the API answers.
 * A field with a list of values goes once for each value.
 */
export async function submitForm<T>(
  path: string, fields: Record<string, string | readonly string[]>, files: File[], fileField = 'files', method: 'POST' | 'PUT' = 'POST',
): Promise<T> {
  const form = new FormData()
  for (const [name, value] of Object.entries(fields)) {
    for (const one of typeof value === 'string' ? [value] : value) form.append(name, one)
  }
  for (const file of files) form.append(fileField, file, file.name)
  return read<T>(await send(path, { method, body: form }))
}

/** Downloads a file with the session, which a plain link cannot carry. */
export async function download(path: string): Promise<Blob> {
  return (await send(path, { accept: '*/*' })).blob()
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : genericMessage()
}
