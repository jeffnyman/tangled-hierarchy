import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './index.css'

const root = document.getElementById('root')

if (!root) {
  throw new Error('Could not find the #root element to mount the app.')
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
