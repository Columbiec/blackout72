import { Component, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './ui/style.css'
import './missions/style.css'

class GameBoundary extends Component<{children: ReactNode}, {failed: boolean}> {
  state = {failed: false}

  static getDerivedStateFromError() {
    return {failed: true}
  }

  render() {
    if (this.state.failed) {
      return <main className="boot-error">
        <h1>BLACKOUT 72</h1>
        <p>Приложение прервано. / The application was interrupted.</p>
        <button className="primary" onClick={() => location.reload()}>Повторить / Reload</button>
      </main>
    }
    return this.props.children
  }
}

const root = document.getElementById('root')
if (root) {
  createRoot(root).render(<GameBoundary><App/></GameBoundary>)
  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.getElementById('boot')?.setAttribute('data-ready', '')
    window.setTimeout(() => document.getElementById('boot')?.remove(), 600)
  }))
}
