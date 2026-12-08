import { useState, type FormEvent } from 'react'
import { ArrowRight, Coffee, Leaf, Loader2, Sparkles } from 'lucide-react'
import { api } from '../../shared/api/client'
import { Brand } from '../../shared/ui/Brand'
import type { User } from '../../shared/types/models'
import { errorText, t } from '../../shared/i18n/language'
import { LanguageSelect } from '../../shared/i18n/LanguageSelect'
import { APP_VERSION } from '../../shared/lib/version'

type AuthPageProps = {
  onLogin: (user: User) => void
  onDemo: () => void
  initialError: string
  resetToken?: string
  onResetComplete?: () => void
}

export function AuthPage({ onLogin, onDemo, initialError, resetToken, onResetComplete }: AuthPageProps) {
  const [register, setRegister] = useState(false)
  const [forgot, setForgot] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(initialError)
  const [notice, setNotice] = useState('')
  const [resetDone, setResetDone] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setBusy(true); setError(''); setNotice('')
    try { onLogin(await api<User>(`/auth/${register ? 'register' : 'login'}`, { method: 'POST', body: JSON.stringify(Object.fromEntries(fields)) })) }
    catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }

  async function submitForgot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setBusy(true); setError(''); setNotice('')
    try {
      await api('/auth/forgot', { method: 'POST', body: JSON.stringify({ email: fields.get('email') }) })
      setNotice(t('如果這個信箱存在，我們已寄出重設連結。'))
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }

  async function submitReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const password = String(fields.get('new_password') || '')
    if (password !== String(fields.get('confirm_password') || '')) {
      setError(t('兩次輸入的密碼不一致。'))
      return
    }
    setBusy(true); setError(''); setNotice('')
    try {
      await api('/auth/reset', { method: 'POST', body: JSON.stringify({ reset_token: resetToken, new_password: password }) })
      setResetDone(true)
      setNotice(t('密碼已重設，請使用新密碼登入。'))
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }

  function backToLogin() {
    setForgot(false); setError(''); setNotice('')
    if (resetToken) onResetComplete?.()
  }

  return <div className="auth-page">
    <section className="auth-story"><Brand light /><div className="auth-story-content"><span className="eyebrow">A LITTLE NOTE. A BETTER LIFE.</span><h1>{t('把生活，')}<br />{t('記得剛剛好')}</h1><p>{t('不只是數字，是一杯喜歡的咖啡，')}<br />{t('一場期待的旅行，和慢慢靠近理想的自己。')}</p><div className="auth-illustration"><div className="illustration-orbit" /><div className="illustration-card"><span><Leaf size={20} />{t('好好生活計畫')}</span><strong>{t('每一小筆，')}<br />{t('都是生活的足跡。')}</strong><div className="illustration-lines"><i /><i /><i /></div><span className="illustration-stamp">DAILY<br />MOMENTS</span></div><div className="floating-coffee"><Coffee size={28} /></div><span className="floating-star">✳</span></div></div><div className="auth-footer">{t('日常')} Ledger <span>—</span>{t('你的生活，值得好好記錄。')}<span className="app-version">{APP_VERSION}</span></div></section>
    <section className="auth-form-side"><div className="auth-language"><LanguageSelect compact /></div><div className="auth-mobile-logo"><Brand /></div><div className="auth-form-wrap">
      {resetToken
        ? <><span className="eyebrow">RESET PASSWORD</span><h2>{t('設定新密碼')}</h2><p>{t('請設定一組新的登入密碼。')}</p><form onSubmit={submitReset}>
          <label>{t('新密碼')}<input name="new_password" type="password" autoComplete="new-password" placeholder={t('請設定至少 8 字元的新密碼')} minLength={8} maxLength={128} required /></label>
          <label>{t('確認新密碼')}<input name="confirm_password" type="password" autoComplete="new-password" placeholder={t('請再次輸入新密碼')} minLength={8} maxLength={128} required /></label>
          {error && <div className="error-message" role="alert">{errorText(error)}</div>}
          {notice && <div className="auth-notice" role="status">{t(notice)}</div>}
          {!resetDone && <button className="button primary auth-submit" disabled={busy}>{busy ? <Loader2 className="spin" size={18} /> : <>{t('重設密碼')}<ArrowRight size={18} /></>}</button>}
        </form><p className="auth-switch"><button onClick={backToLogin}>{t('返回登入')}</button></p></>
        : forgot
          ? <><span className="eyebrow">PASSWORD RESET</span><h2>{t('忘記密碼')}</h2><p>{t('輸入你的電子信箱，我們會寄送重設連結。')}</p><form onSubmit={submitForgot}>
            <label>{t('電子信箱')}<input name="email" type="email" autoComplete="email" placeholder={t('請輸入電子郵件地址')} maxLength={254} required /></label>
            {error && <div className="error-message" role="alert">{errorText(error)}</div>}
            {notice && <div className="auth-notice" role="status">{t(notice)}</div>}
            <button className="button primary auth-submit" disabled={busy}>{busy ? <Loader2 className="spin" size={18} /> : <>{t('寄送重設信')}<ArrowRight size={18} /></>}</button>
          </form><p className="auth-switch"><button onClick={backToLogin}>{t('返回登入')}</button></p></>
          : <><span className="eyebrow">YOUR PERSONAL MONEY JOURNAL</span><h2>{t(register ? '開始你的日常' : '歡迎回到日常')}</h2><p>{t(register ? '為自己留一點心，從第一筆記帳開始。' : '留一點時間，看看生活的收支風景。')}</p><form onSubmit={submit}>
            {register && <label>{t('怎麼稱呼你')}<input name="name" autoComplete="name" placeholder={t('請輸入顯示名稱')} maxLength={40} required /></label>}
            <label>{t(register ? '電子信箱' : '帳號或電子信箱')}<input name="email" type={register ? 'email' : 'text'} autoComplete={register ? 'email' : 'username'} placeholder={t(register ? '請輸入電子郵件地址' : '請輸入帳號或電子郵件地址')} maxLength={254} required /></label>
            <label>{t('密碼')}<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} placeholder={t(register ? '請設定至少 12 字元的密碼' : '請輸入登入密碼')} minLength={register ? 12 : 8} maxLength={128} required /></label>
            {!register && <p className="auth-forgot"><button type="button" onClick={() => { setForgot(true); setError(''); setNotice('') }}>{t('忘記密碼？')}</button></p>}
            {error && <div className="error-message" role="alert">{errorText(error)}</div>}
            <button className="button primary auth-submit" disabled={busy}>{busy ? <Loader2 className="spin" size={18} /> : <>{t(register ? '建立帳號' : '登入日常')}<ArrowRight size={18} /></>}</button>
          </form><p className="auth-switch">{t(register ? '已經有帳號了？' : '還沒有帳號？')}<button onClick={() => { setRegister(!register); setError(''); setNotice('') }}>{t(register ? '直接登入' : '免費開始記帳')}</button></p><div className="auth-divider"><span>{t('先認識一下日常')}</span></div><button className="button secondary demo-button" onClick={onDemo}><Sparkles size={16} />{t('探索示範帳本')}<ArrowRight size={16} /></button></>}
      <p className="auth-privacy"><Leaf size={13} />{t('你的帳本，只屬於你。')}</p><p className="auth-version-line">{APP_VERSION}</p></div></section>
  </div>
}
