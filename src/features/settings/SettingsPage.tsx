import { useState, type FormEvent } from 'react'
import { ArrowDownToLine, Check, FileJson, KeyRound, Languages, Loader2, LockKeyhole, MessageSquare, ShieldCheck, Trash2 } from 'lucide-react'
import { api } from '../../shared/api/client'
import type { LedgerStore } from '../../app/useLedgerData'
import { errorText, t } from '../../shared/i18n/language'
import { useI18n } from '../../shared/i18n/useI18n'
import { LanguageSelect } from '../../shared/i18n/LanguageSelect'
import { Dialog } from '../../shared/ui/Dialog'
import { Presence } from '../../shared/ui/Presence'
import './settings.css'

export function SettingsPage({ store, isDemo, notify, onAccountDeleted }: { store: LedgerStore; isDemo: boolean; notify: (message: string) => void; onAccountDeleted: () => void }) {
  const { language } = useI18n()
  const [exportBusy, setExportBusy] = useState(false)
  const [passwordBusy, setPasswordBusy] = useState(false)
  const [error, setError] = useState('')
  const [lineBusy, setLineBusy] = useState(false)
  const [lineError, setLineError] = useState('')
  const [lineUserId, setLineUserId] = useState('')
  const [lineEnabled, setLineEnabled] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [deletePassword, setDeletePassword] = useState('')
  const [importBusy, setImportBusy] = useState(false)
  async function exportJson() {
    setExportBusy(true)
    try { await store.exportData('json'); notify('已下載完整 JSON 帳本') }
    catch (e) { notify((e as Error).message) } finally { setExportBusy(false) }
  }
  async function importJson(file: File | null) {
    if (!file) return
    setImportBusy(true)
    try {
      const summary = await store.importData(file)
      const totalCreated = summary.accounts.created + summary.categories.created + summary.transactions.created + summary.goals.created + summary.recurring.created
      const totalSkipped = summary.accounts.skipped + summary.categories.skipped + summary.transactions.skipped + summary.goals.skipped + summary.recurring.skipped
      notify(t('已匯入 {created} 筆，略過 {skipped} 筆重複資料。', { created: String(totalCreated), skipped: String(totalSkipped) }))
    } catch (e) { notify(errorText((e as Error).message)) }
    finally { setImportBusy(false) }
  }
  async function saveLine(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form)
    setLineError('')
    if (isDemo) return
    setLineBusy(true)
    try {
      await store.saveLineSettings({ line_user_id: String(data.get('line_user_id') || ''), line_reminders_enabled: lineEnabled })
      notify(t('LINE 提醒已儲存'))
    } catch (e) { setLineError((e as Error).message) } finally { setLineBusy(false) }
  }
  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const fields = new FormData(form)
    setError('')
    if (fields.get('new_password') !== fields.get('confirm_password')) { setError('兩次輸入的新密碼不一致。'); return }
    setPasswordBusy(true)
    try {
      await api('/auth/password', { method: 'POST', body: JSON.stringify({ current_password: fields.get('current_password'), new_password: fields.get('new_password') }) })
      form.reset(); notify('密碼已更新，其他登入階段已失效。')
    } catch (e) { setError((e as Error).message) } finally { setPasswordBusy(false) }
  }
  async function removeAccount() {
    setDeleteBusy(true); setDeleteError('')
    try {
      await api('/auth/account', { method: 'DELETE', body: JSON.stringify({ password: deletePassword }) })
      setDeleting(false)
      onAccountDeleted()
    } catch (e) { setDeleteError((e as Error).message) } finally { setDeleteBusy(false) }
  }
  return <div className="settings-grid">
    <section className="panel settings-panel language-panel"><div className="settings-title"><Languages size={22} /><div><h2>{t('顯示語言')}</h2><p>{t('依照你的選擇顯示介面語言；首次使用時預設為裝置語言。')}</p></div></div><LanguageSelect /><p className="language-current">{t('目前語言：{language}', { language: language === 'en' ? 'English' : '繁體中文' })}</p><p className="field-hint">{t('語言設定會保留在此瀏覽器，套用至登入頁及所有功能。')}<br />{t('切換語言不會更動自訂名稱、備註或帳本資料。')}</p></section>
    <section className="panel settings-panel"><div className="settings-title"><FileJson size={22} /><div><h2>{t('帶走完整帳本')}</h2><p>{t('開放格式，讓資料真正屬於你。')}</p></div></div><div className="export-format"><span>JSON</span><div><strong>Daily Ledger Schema v1</strong><p>{t('全部帳戶、期初與目前餘額、分類、收支、轉帳、儲蓄目標和定期交易。')}</p></div></div><ul className="settings-list"><li>{t('金額一律使用整數分，100 分 = NT$ 1。')}</li><li>{t('保留 ID 與帳戶／分類／目標／定期交易關聯，包含已封存資料。')}</li><li>{t('不包含登入信箱、密碼雜湊、金鑰或登入 Token。')}</li><li>{t('匯出檔是可讀的明文財務資料，請妥善保存。')}</li></ul><button className="button primary full-width" onClick={exportJson} disabled={exportBusy}>{exportBusy ? <Loader2 size={16} className="spin" /> : <ArrowDownToLine size={16} />}{t('匯出完整 JSON')}</button><div className="import-block"><p className="field-hint">{t('從 JSON 檔還原或合併帳戶、分類、收支、目標與定期交易。重複資料會自動略過。')}</p><label className={`button secondary full-width import-button${importBusy ? ' disabled' : ''}`}>{importBusy ? <Loader2 size={16} className="spin" /> : <ArrowDownToLine size={16} style={{ transform: 'rotate(180deg)' }} />}{t(importBusy ? '匯入中…' : '匯入 JSON 帳本')}<input type="file" accept="application/json,.json" disabled={importBusy} onChange={e => { const f = e.target.files?.[0] || null; e.currentTarget.value = ''; void importJson(f) }} hidden /></label></div><p className="field-hint">{t('CSV 月報仍可從「收支紀錄」下載。')}</p></section>
    <section className="panel settings-panel"><div className="settings-title"><KeyRound size={22} /><div><h2>{t('登入密碼')}</h2><p>{t('變更後，其他已登入裝置需重新登入。')}</p></div></div>{isDemo ? <p className="field-hint">{t('示範帳本沒有登入密碼，註冊後即可管理。')}</p> : <form className="settings-form" onSubmit={changePassword}><label>{t('目前密碼')}<input type="password" name="current_password" autoComplete="current-password" minLength={8} maxLength={128} placeholder={t('請輸入目前密碼')} required /></label><label>{t('新密碼')}<input type="password" name="new_password" autoComplete="new-password" minLength={12} maxLength={128} placeholder={t('請設定至少 12 字元的新密碼')} required /></label><label>{t('再次輸入新密碼')}<input type="password" name="confirm_password" autoComplete="new-password" minLength={12} maxLength={128} placeholder={t('請再次輸入新密碼')} required /></label>{error && <div className="error-message" role="alert">{errorText(error)}</div>}<button className="button secondary full-width" disabled={passwordBusy}>{passwordBusy ? <Loader2 size={16} className="spin" /> : <Check size={16} />}{t('更新密碼')}</button></form>}</section>
    <section className="panel settings-panel">
      <div className="settings-title"><MessageSquare size={22} /><div><h2>{t('LINE 每日提醒')}</h2><p>{t('到期前透過 LINE 提醒你，確認後才記帳。')}</p></div></div>
      <form className="settings-form" onSubmit={saveLine}>
        <label className="checkbox-label">
          <input type="checkbox" name="line_reminders_enabled" checked={lineEnabled} onChange={event => setLineEnabled(event.target.checked)} />
          <span><strong>{t(lineEnabled ? '關閉 LINE 提醒' : '啟用 LINE 提醒')}</strong><span>{t('啟用後，到期前的定期交易會透過 LINE 發送提醒；確認後才會在記帳頁記錄。')}</span></span>
        </label>
        <label>{t('LINE 使用者 ID')}<input name="line_user_id" type="text" value={lineUserId} onChange={event => setLineUserId(event.target.value)} placeholder={t('請輸入 LINE 使用者 ID。')} /></label>
        {lineError && <div className="error-message" role="alert">{errorText(lineError)}</div>}
        <button className="button secondary full-width" type="submit" disabled={lineBusy}>{lineBusy ? <Loader2 size={16} className="spin" /> : <Check size={16} />}{t('儲存變更')}</button>
      </form>
    </section>
    {!isDemo && <section className="panel settings-panel danger-panel"><div className="settings-title"><Trash2 size={22} /><div><h2>{t('刪除帳號')}</h2><p>{t('此操作無法復原，請先匯出需要的資料。')}</p></div></div><button type="button" className="button danger full-width" onClick={() => { setDeleteError(''); setDeletePassword(''); setDeleting(true) }}>{t('刪除帳號與所有資料')}</button></section>}
    <section className="panel settings-panel security-panel"><div className="settings-title"><ShieldCheck size={22} /><div><h2>{t('隱私設計')}</h2><p>{t('資料與密鑰，分開保護。')}</p></div></div><div className="privacy-features"><div><LockKeyhole size={18} /><strong>{t('財務內容加密')}</strong><p>{t('帳戶、銀行、金額、日期、分類、備註與個人資料，加密後才存入 MongoDB。')}</p></div><div><KeyRound size={18} /><strong>{t('密碼不可逆')}</strong><p>{t('Argon2id 搭配獨立 pepper 與每筆隨機 salt，登入簽章與資料加密使用不同密鑰。')}</p></div></div><p className="field-hint">{t('這是伺服器端加密，並非端對端加密。資料庫仍保留隨機 ID、資料關聯與不可讀查詢索引；若伺服器與金鑰一併被取得，隱私仍有風險。')}</p></section>
    <Presence>{deleting && <Dialog title="刪除帳號？" className="small-dialog" onClose={() => { if (!deleteBusy) setDeleting(false) }}>
      <p className="muted">{t('帳號、所有資金帳戶、收支紀錄、分類、目標、定期交易與通知設定都會被永久移除，無法復原。')}</p>
      <form className="settings-form" onSubmit={event => { event.preventDefault(); void removeAccount() }}>
        <label>{t('輸入目前密碼以確認')}<input type="password" autoComplete="current-password" minLength={8} maxLength={128} value={deletePassword} onChange={event => setDeletePassword(event.target.value)} placeholder={t('請輸入目前密碼')} required /></label>
        {deleteError && <div className="error-message" role="alert">{errorText(deleteError)}</div>}
        <div className="dialog-actions"><button type="button" className="button secondary" disabled={deleteBusy} onClick={() => setDeleting(false)}>{t('取消')}</button><button type="submit" className="button danger" disabled={deleteBusy}>{deleteBusy ? <Loader2 size={16} className="spin" /> : <Trash2 size={16} />}{t('確認刪除')}</button></div>
      </form>
    </Dialog>}</Presence>
  </div>
}
