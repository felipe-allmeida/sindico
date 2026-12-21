/** What Facebook answers when its popup closes: the token when the person signed in, nothing when they gave up. */
export type FacebookLoginResponse = { authResponse?: { accessToken: string } | null }

/** The part of the JavaScript SDK of Facebook this site uses: a popup that returns an access token. */
export interface FacebookSdk {
  init(options: { appId: string; version: string; cookie: boolean; xfbml: boolean }): void
  /** Opens the popup of Facebook. The SDK refuses an async function as the callback. */
  login(callback: (response: FacebookLoginResponse) => void, options: { scope: string }): void
}

declare global {
  interface Window {
    FB?: FacebookSdk
  }
}

const source = 'https://connect.facebook.net/pt_BR/sdk.js'
/** The version of the Graph API the SDK talks to. */
const version = 'v23.0'
let loading: Promise<FacebookSdk> | null = null

/**
 * Loads the SDK of Facebook once, starts it with the app ID and returns it. Rejects when the script cannot be loaded.
 * @remarks The SDK keeps no cookie and reads no Facebook markup on the page: it is only the popup of the sign-in.
 */
export function loadFacebook(appId: string): Promise<FacebookSdk> {
  const ready = window.FB
  if (ready) return Promise.resolve(ready)
  loading ??= new Promise<FacebookSdk>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = source
    script.async = true
    script.onload = () => {
      const sdk = window.FB
      if (!sdk) return reject(new Error('Facebook sign-in did not load'))
      sdk.init({ appId, version, cookie: false, xfbml: false })
      resolve(sdk)
    }
    script.onerror = () => reject(new Error('Facebook sign-in did not load'))
    document.head.appendChild(script)
  }).catch((error: unknown) => {
    loading = null
    throw error
  })
  return loading
}
