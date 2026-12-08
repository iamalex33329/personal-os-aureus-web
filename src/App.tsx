import { useCallback, useEffect, useState } from 'react'
import { Workspace } from './app/Workspace'
import { AuthPage } from './features/auth/AuthPage'
import { api, ApiError } from './shared/api/client'
import { Brand, Loading } from './shared/ui/Brand'
import type { User } from './shared/types/models'
import { t } from './shared/i18n/language'
import { useI18n } from './shared/i18n/useI18n'

export default function App() {
  useI18n()
  const [user, setUser] = useState<User | null>(null)
  const [isDemo, setIsDemo] = useState(false)
  const [booting, setBooting] = useState(true)
  const [error, setError] = useState('')
  const [resetToken, setResetToken] = useState(() => new URLSearchParams(window.location.search).get('reset_token'))
  useEffect(() => {
    let alive = true
    api<User>('/auth/me').then(u => { if (alive) setUser(u) }).catch(e => {
      if (alive && (!(e instanceof ApiError) || e.status !== 401)) setError(e.message)
    }).finally(() => { if (alive) setBooting(false) })
    return () => { alive = false }
  }, [])
  const expired = useCallback((message: string) => { setUser(null); setIsDemo(false); setError(message) }, [])
  async function logout() {
    if (!isDemo) await api('/auth/logout', { method: 'POST' })
    setUser(null); setIsDemo(false); setError('')
  }
  function accountDeleted() { setUser(null); setIsDemo(false); setError(t('帳號與所有資料已永久刪除。')) }
  function finishReset() {
    setResetToken(null)
    const url = new URL(window.location.href)
    url.searchParams.delete('reset_token')
    window.history.replaceState({}, '', url.pathname + url.search)
  }
  if (resetToken) return <AuthPage initialError={error} resetToken={resetToken} onResetComplete={finishReset} onLogin={u => { setUser(u); setIsDemo(false) }} onDemo={() => { setUser({ id: 'demo', name: '生活家', email: 'demo@ledger.local' }); setIsDemo(true) }} />
  if (booting) return <div className="boot"><Brand /><Loading /></div>
  if (!user) return <AuthPage initialError={error} onLogin={u => { setUser(u); setIsDemo(false) }} onDemo={() => { setUser({ id: 'demo', name: '生活家', email: 'demo@ledger.local' }); setIsDemo(true) }} />
  return <Workspace key={user.id} user={user} isDemo={isDemo} onLogout={logout} onUnauthorized={expired} onAccountDeleted={accountDeleted} />
}
