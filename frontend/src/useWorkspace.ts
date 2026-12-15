import { useCallback, useEffect, useState } from 'react'
import { copy } from './copy'
import type { Attempt, Control, SearchMode } from './models'
import { getTeam, type Chat, type Profile, type Question, type Thread } from './models'

export function useWorkspace(token: string) {
  const [profile, setProfile] = useState<Profile>()
  const [chats, setChats] = useState<Chat[]>([])
  const [thread, setThread] = useState<Thread>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const language = profile?.language ?? 'en'
  const t = copy[language]
  const team = getTeam(t, profile?.names ?? {})
  const onAttempt = useCallback((attempt: Attempt) => {
    setThread(current => current && ({ ...current, messages: current.messages.map(message =>
      message.attempt?.id === attempt.id && ['queued', 'running'].includes(message.attempt.status)
        ? { ...message, attempt } : message) }))
  }, [])
  for (const { attempt, target } of thread?.messages ?? []) {
    if (attempt?.status === 'waiting_input' || attempt?.status === 'queued') {
      const agent = team.find(a => a.role === target)
      if (agent?.status === t.idle) agent.status = t[attempt.status]
    }
    if (attempt?.status !== 'running') continue
    const reports = attempt.result?.reports
    for (const agent of team) {
      const role = agent.role
      if (role === target) agent.status = reports && attempt.result?.stage === 'researching' ? t.coordinating : t.running
      if (reports && (role === 'market' || role === 'researcher') && !reports[role]) {
        agent.status = role === 'market' ? t.analyzing : t.researching
      }
    }
  }

  function api<T>(path: string, method?: string, data?: unknown): Promise<T>
  async function api<T>(path: string, method = 'GET', data?: unknown): Promise<T | undefined> {
    const response = await fetch('/api/' + path, {
      method, body: JSON.stringify(data),
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': token },
    })
    if (!response.ok) throw new Error(String(response.status))
    return response.status === 204 ? undefined : response.json()
  }

  async function run(action: () => Promise<void>, invalid?: string) {
    setBusy(true)
    setError('')
    try { await action(); return true }
    catch (e) {
      const code = e instanceof Error ? e.message : ''
      setError(code === '403' ? t.accessDenied : code === '409' ? t.changedRun :
        invalid && code === '400' ? invalid : t.error)
      return false
    } finally { setBusy(false) }
  }

  useEffect(() => {
    void run(async () => {
      const [settings, list] = await Promise.all([api<Profile>('profile/'), api<Chat[]>('chats/')])
      setProfile(settings)
      setChats(list)
    })
  }, [])
  useEffect(() => {
    document.documentElement.lang = language
    return () => { document.documentElement.lang = 'en' }
  }, [language])

  const waiting = thread?.messages.find(m => m.attempt?.status === 'waiting_input')
  const control: Control = (id, action, text) => run(async () => {
    if (!thread) return
    let updated: Attempt
    try {
      updated = await api<Attempt>('research/' + id + '/', 'POST', { action, text })
    } catch (e) {
      if (e instanceof Error && e.message === '409') setThread(await api<Thread>('chats/' + thread.id + '/'))
      throw e
    }
    setThread(current => current && ({ ...current, messages: current.messages.map(m =>
      m.attempt?.id === id ? { ...m, attempt: updated } : m) }))
    setChats(await api<Chat[]>('chats/'))
  }, t.invalidAsset)

  function send(text: string, searchMode: SearchMode) {
    if (waiting?.attempt) return control(waiting.attempt.id, 'clarify', text)
    const target = team.find(agent => {
      const prefix = '@' + agent.name.toLowerCase()
      return text.toLowerCase().startsWith(prefix) && /^[\s,:!?]|^$/.test(text.slice(prefix.length))
    })?.role ?? 'coordinator'
    return run(async () => {
      let next: Thread
      const request = { text, target, search_mode: searchMode }
      if (thread) {
        const { chat, message } = await api<{ chat: Chat; message: Question }>(
          'chats/' + thread.id + '/messages/', 'POST', request)
        next = { ...chat, messages: [...thread.messages, message] }
      } else next = await api<Thread>('chats/', 'POST', request)
      setThread(current => thread && current?.id === next.id
        ? { ...next, messages: [...current.messages, next.messages[next.messages.length - 1]] } : next)
      setChats([next, ...chats.filter(c => c.id !== next.id)])
    })
  }

  const update = (patch: Partial<Profile>) => run(async () => {
    setProfile(await api<Profile>('profile/', 'PATCH', patch))
  })

  const open = (id: number) => run(async () => {
    setThread(await api<Thread>('chats/' + id + '/'))
  })

  const pin = (chat: Chat) => run(async () => {
    const updated = await api<Chat>('chats/' + chat.id + '/', 'PATCH', { pinned: !chat.pinned })
    setChats(chats.map(c => c.id === chat.id ? updated : c))
    setThread(current => current?.id === chat.id ? { ...current, ...updated } : current)
  })

  const remove = (id: number) => run(async () => {
    await api('chats/' + id + '/', 'DELETE')
    setChats(chats.filter(c => c.id !== id))
    if (thread?.id === id) setThread(undefined)
  })

  const changePassword = (data: FormData) => run(async () => {
    await api('profile/password/', 'POST', Object.fromEntries(data))
  }, t.invalid)

  return { profile, chats, thread, team, t, error, busy, send, update, open, pin, remove, onAttempt, control, waiting,
    changePassword, clearError: () => setError(''), reset: () => setThread(undefined) }
}
