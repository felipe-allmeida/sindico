/** The part of Google Identity Services this site uses: the button that returns an ID token. */
export interface GoogleId {
  initialize(options: { client_id: string; callback: (response: { credential?: string }) => void }): void
  renderButton(parent: HTMLElement, options: Record<string, string | number>): void
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleId } }
  }
}

const source = 'https://accounts.google.com/gsi/client'
let loading: Promise<GoogleId> | null = null

/** Loads the script of Google once and returns its sign-in object. Rejects when the script cannot be loaded. */
export function loadGoogle(): Promise<GoogleId> {
  const ready = window.google?.accounts?.id
  if (ready) return Promise.resolve(ready)
  loading ??= new Promise<GoogleId>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = source
    script.async = true
    script.onload = () => {
      const id = window.google?.accounts?.id
      if (id) resolve(id)
      else reject(new Error('Google sign-in did not load'))
    }
    script.onerror = () => reject(new Error('Google sign-in did not load'))
    document.head.appendChild(script)
  }).catch((error: unknown) => {
    loading = null
    throw error
  })
  return loading
}
