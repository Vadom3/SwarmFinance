import { useState } from 'react'
import { LogOut, UserRound } from 'lucide-react'
import { Button, Choices, Field, SelectField } from './ui/controls'
import { Robot } from './ui/identity'
import { UsagePanel } from './UsagePanel'
import { WalletPanel } from './WalletPanel'
import type { useSolanaWallet } from './useSolanaWallet'
import { agents, type Profile, type Labels } from './models'

type PasswordProps = { t: Labels; busy: boolean; changePassword: (data: FormData) => Promise<boolean> }

export function PasswordForm({ t, busy, changePassword }: PasswordProps) {
  const [changed, setChanged] = useState(false)
  return <form onChange={() => setChanged(false)} onSubmit={async event => {
    event.preventDefault()
    const form = event.currentTarget
    const saved = await changePassword(new FormData(form))
    setChanged(saved)
    if (saved) form.reset()
  }}>
    {['old_password', 'new_password1', 'new_password2'].map((field, i) =>
      <Field key={field} label={[t.old, t.next, t.repeat][i]} type="password" name={field} required maxLength={1024}
        autoComplete={i ? 'new-password' : 'current-password'} />)}
    <Button type="submit" variant="action" disabled={busy}>{t.change}</Button>
    {changed && <p role="status">{t.changed}</p>}
  </form>
}

type Props = PasswordProps & {
  wallet: ReturnType<typeof useSolanaWallet>
  username: string
  chatCount: number
  profile: Profile
  update: (patch: Partial<Profile>) => void
  logout: () => void
}

export function ProfileScreen({ wallet, username, chatCount, profile, update, logout, t, busy, changePassword }: Props) {
  return <section className="panel">
    <div className="row"><h1>{username}</h1><Button disabled={busy} onClick={logout}><LogOut size={18} />{t.logout}</Button></div>
    <p>{t.count} · {chatCount}</p>
    <WalletPanel wallet={wallet} t={t} />
    <UsagePanel t={t} />
    <h2>{t.avatar}</h2>
    <Choices className="avatars" options={[0, ...agents.map((_, i) => i + 1)]} selected={profile.avatar}
      label={avatar => avatar ? t.avatar + ' ' + avatar : t.none} disabled={busy}
      render={avatar => avatar ? <Robot index={avatar - 1} /> : <UserRound />}
      onSelect={avatar => update({ avatar })} />
    <SelectField label={t.language} value={profile.language} disabled={busy}
      onChange={e => update({ language: e.target.value as Profile['language'] })}>
      <option value="en">English</option><option value="uk">Українська</option><option value="pl">Polski</option>
    </SelectField>
    <PasswordForm t={t} busy={busy} changePassword={changePassword} />
  </section>
}
