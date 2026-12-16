import type { ReactNode } from 'react'
import { Button } from './controls'
import { DemoLink } from './DemoLink'

export function Alert({ message }: { message: string }) {
  return message ? <p role="alert">{message}</p> : null
}

type Props = { error: string; retry: () => void; retryLabel: string; loading?: string; children?: ReactNode }

export function LoadingScreen({ error, retry, retryLabel, loading = '…', children }: Props) {
  return <main className="centered">
    <DemoLink />
    {children}
    {error ? <><Alert message={error} /><Button variant="primary" onClick={retry}>{retryLabel}</Button></>
      : <p role="status">{loading}</p>}
  </main>
}
