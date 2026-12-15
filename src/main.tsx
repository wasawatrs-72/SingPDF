import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { loadThemePreference } from './utils/storage.ts'

document.documentElement.classList.toggle(
  'dark',
  loadThemePreference() === 'dark',
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
