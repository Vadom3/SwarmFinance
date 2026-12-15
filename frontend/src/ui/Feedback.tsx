import type { ReactNode } from 'react'
import { Button } from './controls'

export function Alert({ message }: { message: string }) {
  return message ? <p role="alert">{message}</p> : null
}

type Props = { error: string; retry: () => void; retryLabel: string; loading?: string; children?: ReactNode }

export function LoadingScreen({ error, retry, retryLabel, loading = '…', children }: Props) {
  return <main className="centered">
    {children}
    {error ? <><Alert message={error} /><Button variant="primary" onClick={retry}>{retryLabel}</Button></>
      : <p role="status">{loading}</p>}
  </main>
}
