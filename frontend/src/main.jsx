import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { setLang } from './lib/i18n.js'
import { useStore } from './store/useStore.js'
import { bindViewport } from './lib/viewport.js'
import './index.css'

bindViewport()

// The words first, then the screen: drawn at once, the app opened in English and flipped to your
// language a moment later. Not held up for long, though — a slow network still gets the app.
const words = setLang(useStore.getState().S.lang)
Promise.race([words, new Promise(r => setTimeout(r, 1500))]).then(() =>
  createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)
)

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {})
  // The worker only starts after this page has fetched its own files, so on a first visit it never
  // saw them, and the app wouldn't open offline until the second. Hand it the list.
  addEventListener('load', () => navigator.serviceWorker.ready.then(reg => reg.active?.postMessage({
    cache: performance.getEntriesByType('resource').map(r => r.name).filter(u => u.startsWith(location.origin) && u.includes('/assets/')),
  })).catch(() => {}))
}

// Installed to the home screen, ask that the log isn't cleared when the phone runs low on space.
// Not in a plain tab: Firefox puts a permission prompt up for it.
if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) navigator.storage?.persist?.().catch(() => {})
