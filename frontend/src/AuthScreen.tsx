import { useState } from 'react'
import { ArrowRight, Eye, EyeOff, KeyRound, UserRound } from 'lucide-react'
import { Brand } from './ui/identity'
import { DemoLink } from './ui/DemoLink'
import { Button, Field, IconButton } from './ui/controls'
import { Alert } from './ui/Feedback'

type Props = {
  busy: boolean
  error: string
  clearError: () => void
  submit: (action: 'register' | 'login', data: FormData) => void
}

export function AuthScreen({ busy, error, clearError, submit }: Props) {
  const [registering, setRegistering] = useState(false)
  const [visible, setVisible] = useState(false)

  return <main className="auth">
    <DemoLink />
    <aside className="art">
      <Brand />
      <p>Solana market<br />research<span>.</span></p>
    </aside>
    <section className="entry">
      <div className="w-full max-w-[390px]">
        <h1>{registering ? 'Create account' : 'Welcome back'}</h1>
        <p className="intro">{registering ? 'Choose a username and password.' : 'Sign in to your research workspace.'}</p>
        <form key={String(registering)} onSubmit={event => {
          event.preventDefault()
          if (!busy) submit(registering ? 'register' : 'login', new FormData(event.currentTarget))
        }}>
          <Field label="Username" id="username" name="username" leading={<UserRound size={19} />}
            placeholder="Enter your username" autoComplete="username" autoCapitalize="none"
            spellCheck={false} required maxLength={150} />
          <Field label="Password" id="password" name="password" leading={<KeyRound size={19} />}
            type={visible ? 'text' : 'password'} placeholder={registering ? 'At least 8 characters' : 'Enter your password'}
            autoComplete={registering ? 'new-password' : 'current-password'}
            required minLength={registering ? 8 : undefined} maxLength={1024}
            trailing={<IconButton label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>
              {visible ? <EyeOff size={19} /> : <Eye size={19} />}
            </IconButton>} />
          <Alert message={error} />
          <Button type="submit" variant="primary" disabled={busy}>
            {busy ? 'Please wait…' : registering ? 'Create account' : 'Sign in'} <ArrowRight size={19} />
          </Button>
        </form>
        <p className="switch">
          {registering ? 'Already have an account?' : 'New to SwarmFinance?'}{' '}
          <Button disabled={busy} onClick={() => {
            setRegistering(!registering)
            clearError()
            setVisible(false)
          }}>{registering ? 'Sign in' : 'Create account'}</Button>
        </p>
      </div>
    </section>
  </main>
}
