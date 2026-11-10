import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import './ui/theme'
import App from './App.tsx'

// Spotify only accepts the loopback IP as a redirect URI, and the redirect URI is built from location.origin,
// so a dev session opened on "localhost" would fail sign-in with "redirect_uri: Not matching configuration".
if (location.hostname === 'localhost') {
  location.replace(location.href.replace('//localhost', '//127.0.0.1'))
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
