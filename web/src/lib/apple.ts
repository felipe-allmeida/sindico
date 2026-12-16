/** The part of Sign in with Apple JS this site uses: a popup that returns an ID token. */
export interface AppleId {
  auth: {
    init(options: { clientId: string; scope: string; redirectURI: string; usePopup: boolean }): void
    /** Opens the popup of Apple. Rejects with `{ error }` when the person closes it or Apple cannot finish. */
    signIn(): Promise<{ authorization: { id_token: string } }>
  }
}

declare global {
  interface Window {
    AppleID?: AppleId
  }
}

const source = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js'
let loading: Promise<AppleId> | null = null

/** Loads the script of Apple once and returns its sign-in object. Rejects when the script cannot be loaded. */
export function loadApple(): Promise<AppleId> {
  const ready = window.AppleID
  if (ready) return Promise.resolve(ready)
  loading ??= new Promise<AppleId>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = source
    script.async = true
    script.onload = () => {
      const id = window.AppleID
      if (id) resolve(id)
      else reject(new Error('Apple sign-in did not load'))
    }
    script.onerror = () => reject(new Error('Apple sign-in did not load'))
    document.head.appendChild(script)
  }).catch((error: unknown) => {
    loading = null
    throw error
  })
  return loading
}

/**
 * The sign-in screen of the panel, which Apple asks for as the address it returns to.
 * @remarks With the popup Apple does not go there, but the address must be one of those registered for the Services ID.
 */
export function appleRedirectUri(): string {
  const base = import.meta.env.BASE_URL
  return `${location.origin}${base.endsWith('/') ? base : `${base}/`}login`
}
