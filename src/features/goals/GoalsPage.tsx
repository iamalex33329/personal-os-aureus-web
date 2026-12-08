import { useState, type FormEvent } from 'react'
import { CalendarDays, Check, Loader2, Pencil, Plus, Target, Trash2 } from 'lucide-react'
import type { Goal, GoalDraft } from '../../shared/types/models'
import type { LedgerStore } from '../../app/useLedgerData'
import { dateLabel, localDate } from '../../shared/lib/format'
import { moneyIn } from '../../shared/lib/currency'
import { Dialog } from '../../shared/ui/Dialog'
import { Presence } from '../../shared/ui/Presence'
import { errorText, t } from '../../shared/i18n/language'
import { accountLabel } from '../../shared/i18n/labels'
import './goals.css'

function monthlyNeeded(remaining: number, targetDate: string | null) {
  if (!targetDate || remaining <= 0 || targetDate < localDate()) return null
  const today = new Date()
  const target = new Date(`${targetDate}T12:00:00`)
  const months = (target.getFullYear() - today.getFullYear()) * 12 + target.getMonth() - today.getMonth() + (target.getDate() > today.getDate() ? 1 : 0)
  return remaining / Math.max(1, months)
}

function GoalDialog({ goal, accounts, goals, onClose, onSave }: { goal: Goal | null; accounts: LedgerStore['accounts']; goals: Goal[]; onClose: () => void; onSave: LedgerStore['saveGoal'] }) {
  const available = accounts.filter(account => (!account.archived || account.id === goal?.account_id) && (account.id === goal?.account_id || !goals.some(item => item.account_id === account.id)))
  const [accountId, setAccountId] = useState(goal?.account_id || available[0]?.id || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const account = accounts.find(item => item.id === accountId)
  const currency = account?.currency || 'TWD'
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const target = Number(data.get('target_amount'))
    setError('')
    if (!accountId) { setError('請先建立一個可用的資金帳戶。'); return }
    if (!(target > 0)) { setError('目標金額需大於 0。'); return }
    setBusy(true)
    const draft: GoalDraft = { name: String(data.get('name')).trim(), account_id: accountId, target_amount: target, target_date: String(data.get('target_date') || '') || null }
    try { await onSave(draft, goal?.id); onClose() }
    catch (e) { setError((e as Error).message); setBusy(false) }
  }
  return <Dialog title={goal ? '編輯儲蓄目標' : '建立儲蓄目標'} onClose={() => { if (!busy) onClose() }}><form onSubmit={submit}>
    <label>{t('目標名稱')}<input autoFocus name="name" defaultValue={goal?.name || ''} placeholder={t('請輸入目標名稱')} maxLength={60} required /></label>
    <label>{t('連結帳戶')}<select value={accountId} onChange={event => setAccountId(event.target.value)} required disabled={!available.length}>{available.map(item => <option value={item.id} key={item.id}>{accountLabel(item)} · {moneyIn(item.balance, item.currency)}</option>)}</select></label>
    <div className="form-grid">
      <label>{t('目標金額（{currency}）', { currency })}<input name="target_amount" type="number" inputMode="decimal" step="0.01" min="0.01" max="999999999" defaultValue={goal?.target_amount} placeholder="0.00" required /></label>
      <label>{t('目標日期')} <span className="optional">{t('選填')}</span><input name="target_date" type="date" defaultValue={goal?.target_date || ''} /></label>
    </div>
    <p className="field-hint">{t('每個帳戶只能設定一個儲蓄目標；進度會跟著該帳戶的目前餘額或股票市值更新。')}</p>
    {!available.length && <p className="field-hint">{t('目前沒有可設定目標的帳戶。請先建立新的資金帳戶，或為其他帳戶保留目標。')}</p>}
    {error && <div role="alert" className="error-message">{errorText(error)}</div>}
    <div className="dialog-actions"><button type="button" className="button secondary" disabled={busy} onClick={onClose}>{t('取消')}</button><button className="button primary" disabled={busy || !available.length}>{busy ? <Loader2 size={16} className="spin" /> : <Check size={16} />}{goal ? t('儲存目標') : t('建立目標')}</button></div>
  </form></Dialog>
}

function GoalCard({ goal, account, onEdit, onDelete }: { goal: Goal; account: LedgerStore['accounts'][number] | undefined; onEdit: () => void; onDelete: () => void }) {
  const currency = account?.currency || 'TWD'
  const saved = Math.max(account?.balance || 0, 0)
  const remaining = Math.max(goal.target_amount - saved, 0)
  const completed = saved >= goal.target_amount
  const percent = goal.target_amount > 0 ? Math.min(100, Math.round(saved / goal.target_amount * 100)) : 0
  const overdue = !!goal.target_date && !completed && goal.target_date < localDate()
  const monthly = monthlyNeeded(remaining, goal.target_date)
  return <article className={`goal-card ${completed ? 'goal-complete' : ''}`}>
    <div className="goal-card-top"><span className="goal-symbol"><Target size={20} /></span><span className={`goal-status ${completed ? 'is-complete' : ''}`}>{completed ? t('已達成') : t('進行中')}</span><div className="goal-card-actions"><button className="icon-button" aria-label={t('編輯目標 {name}', { name: goal.name })} onClick={onEdit}><Pencil size={15} /></button><button className="icon-button" aria-label={t('刪除目標 {name}', { name: goal.name })} onClick={onDelete}><Trash2 size={15} /></button></div></div>
    <h3>{goal.name}</h3>
    <p className="goal-account">{account ? accountLabel(account) : t('找不到連結的帳戶')}{account?.archived && <span className="archive-badge">{t('已封存')}</span>}{account?.exclude_from_net_worth && <span className="archive-badge">{t('不計入淨資產')}</span>}</p>
    <div className="goal-amounts"><strong>{moneyIn(saved, currency)}</strong><span>{t('目標 {amount}', { amount: moneyIn(goal.target_amount, currency) })}</span></div>
    <div className="goal-progress" role="progressbar" aria-label={t('儲蓄進度')} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${percent}%` }} /></div>
    <div className="goal-meta"><span>{t('完成 {percent}%', { percent })}</span><strong>{completed ? t('已達成') : t('還差 {amount}', { amount: moneyIn(remaining, currency) })}</strong></div>
    <div className="goal-foot"><span><CalendarDays size={14} />{goal.target_date ? t('目標日期 {date}', { date: dateLabel(goal.target_date) }) : t('未設定目標日期')}{overdue && <em>{t('已逾期')}</em>}</span>{monthly !== null && <span>{t('每月約存 {amount}', { amount: moneyIn(monthly, currency) })}</span>}</div>
  </article>
}

export function GoalsPage({ store, notify }: { store: LedgerStore; notify: (message: string) => void }) {
  const [editor, setEditor] = useState<Goal | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Goal | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const completed = store.goals.filter(goal => (store.accounts.find(account => account.id === goal.account_id)?.balance || 0) >= goal.target_amount).length
  const deletingAccount = deleting ? store.accounts.find(account => account.id === deleting.account_id) : undefined
  const hasAvailableAccount = store.accounts.some(account => !account.archived)
  async function remove() {
    if (!deleting) return
    setDeleteBusy(true)
    try { await store.deleteGoal(deleting.id); setDeleting(null); notify('已刪除儲蓄目標') }
    catch (e) { notify((e as Error).message) }
    finally { setDeleteBusy(false) }
  }
  return <section className="goals-page">
    <div className="assets-banner goals-banner"><div><span>{t('儲蓄目標總覽')}</span><strong>{completed} / {store.goals.length}</strong><p>{store.goals.length ? t('已達成 {done} 個目標，繼續讓想望慢慢靠近。', { done: completed }) : t('把想望連到一個帳戶，進度會隨餘額或股票市值自動更新。')}</p></div><Target size={46} strokeWidth={1} /></div>
    <div className="feature-toolbar"><div><h2>{t('我的儲蓄目標')} <span>{store.goals.length}</span></h2><p>{t('為每個想望留一個位置，也為未來的自己留下一點餘裕。')}</p></div><button className="button primary" onClick={() => hasAvailableAccount ? setEditor('new') : notify('請先建立一個可用的資金帳戶。')}><Plus size={16} />{t('建立目標')}</button></div>
    {store.goals.length ? <div className="goals-grid">{store.goals.map(goal => <GoalCard key={goal.id} goal={goal} account={store.accounts.find(account => account.id === goal.account_id)} onEdit={() => setEditor(goal)} onDelete={() => setDeleting(goal)} />)}</div>
      : <div className="panel empty-state goals-empty"><div><Target size={27} /></div><h3>{t('還沒有儲蓄目標')}</h3><p>{t('從一個想望開始，例如旅行、緊急預備金，或一件期待已久的事。')}</p><button className="button primary" onClick={() => hasAvailableAccount ? setEditor('new') : notify('請先建立一個可用的資金帳戶。')}><Plus size={16} />{t('建立第一個目標')}</button></div>}
    <Presence>{editor && <GoalDialog goal={editor === 'new' ? null : editor} accounts={store.accounts} goals={store.goals} onClose={() => setEditor(null)} onSave={async (draft, id) => { await store.saveGoal(draft, id); notify(id ? '已更新儲蓄目標' : '已建立儲蓄目標') }} />}</Presence>
    <Presence>{deleting && <Dialog title="要刪除這個儲蓄目標嗎？" onClose={() => { if (!deleteBusy) setDeleting(null) }} className="small-dialog"><p className="delete-description"><span>{deleting.name}</span><strong>{moneyIn(deleting.target_amount, deletingAccount?.currency || 'TWD')}</strong></p><p className="muted">{t('刪除後只會移除目標，不會影響帳戶或交易紀錄。')}</p><div className="dialog-actions"><button className="button secondary" disabled={deleteBusy} onClick={() => setDeleting(null)}>{t('保留目標')}</button><button className="button danger" disabled={deleteBusy} onClick={remove}>{deleteBusy ? <Loader2 size={16} className="spin" /> : <Trash2 size={16} />}{t('確認刪除')}</button></div></Dialog>}</Presence>
  </section>
}
