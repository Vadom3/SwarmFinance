export type Session = { username: string | null; csrfToken: string }
export type Action = 'login' | 'register' | 'logout'

export async function requestSession(action?: Action, csrfToken?: string, data?: FormData): Promise<Session> {
  const response = await fetch('/api/auth/' + (action ?? 'session') + '/', {
    method: action ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRFToken': csrfToken ?? '',
    },
    body: data ? JSON.stringify(Object.fromEntries(data)) : undefined,
  })
  if (response.status === 403) throw new Error('expired')
  if (response.status === 400) {
    const error = await response.json()
    throw new Error(error.detail ?? error.username?.[0] ?? error.password?.[0] ?? 'invalid')
  }
  if (!response.ok) throw new Error('offline')
  return response.json()
}
