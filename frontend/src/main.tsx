import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { requestSession, type Action, type Session } from './auth'
import './styles.css'
import { AuthScreen } from './AuthScreen'
import { Workspace } from './Workspace'
import { Brand } from './ui/identity'
import { LoadingScreen, Alert } from './ui/Feedback'

function App() {
  const [session, setSession] = useState<Session>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function updateSession(action?: Action, data?: FormData) {
    setBusy(true)
    setError('')
    try {
      setSession(await requestSession(action, session?.csrfToken, data))
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : ''
      if (message === 'expired') {
        setSession(undefined)
        setError('Your session changed. Reload to continue.')
      } else if (reason instanceof TypeError || message === 'offline') {
        setError('Could not reach the server. Please try again.')
      } else {
        setError(message || 'Please check your details.')
      }
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => { void updateSession() }, [])

  if (!session) return <LoadingScreen error={error} retry={() => updateSession()} retryLabel="Reload" loading="Loading…">
    <Brand />
  </LoadingScreen>

  if (session.username) return <>
    <Alert message={error} />
    <Workspace username={session.username} token={session.csrfToken} logo={<Brand />} logout={() => updateSession('logout')} />
  </>

  return <AuthScreen busy={busy} error={error} clearError={() => setError('')} submit={updateSession} />
}

createRoot(document.getElementById('root')!).render(<App />)
