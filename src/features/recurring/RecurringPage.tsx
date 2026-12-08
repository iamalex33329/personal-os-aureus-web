import { useState, type FormEvent } from 'react'
import { ArrowDownLeft, ArrowLeftRight, ArrowRight, ArrowUpRight, Bell, CalendarClock, CalendarDays, Check, Loader2, Pencil, Plus, Repeat2, SkipForward, Trash2 } from 'lucide-react'
import type { Account, Category, Kind, RecurringDraft, RecurringFrequency, RecurringRule } from '../../shared/types/models'
import type { LedgerStore } from '../../app/useLedgerData'
import { dateLabel, localDate } from '../../shared/lib/format'
import { moneyIn } from '../../shared/lib/currency'
import { daysUntil, dueRecurring, recurringState } from '../../shared/lib/recurrence'
import { Dialog } from '../../shared/ui/Dialog'
import { Presence } from '../../shared/ui/Presence'
import { CategoryPicker } from '../../shared/ui/CategoryPicker'
import { errorText, t } from '../../shared/i18n/language'
import { accountLabel, categoryLabel } from '../../shared/i18n/labels'
import './recurring.css'

const frequencyLabels: Record<RecurringFrequency, string> = { weekly: '每週', monthly: '每月', yearly: '每年' }
const kindIcons = { expense: ArrowUpRight, income: ArrowDownLeft, transfer: ArrowLeftRight }

function RecurringDialog({ rule, accounts, categories, onClose, onSave }: { rule: RecurringRule | null; accounts: Account[]; categories: Category[]; onClose: () => void; onSave: LedgerStore['saveRecurring'] }) {
  const availableAccounts = accounts.filter(account => account.kind !== 'stock' && (!account.archived || account.id === rule?.account_id || account.id === rule?.to_account_id))
  const [type, setType] = useState<Kind>(rule?.type || 'expense')
  const [accountId, setAccountId] = useState(rule?.account_id || availableAccounts.find(account => !account.archived)?.id || '')
  const [target, setTarget] = useState(rule?.to_account_id || '')
  const [category, setCategory] = useState(rule?.category_id || categories.find(item => item.type === type && !item.archived)?.id || '')
  const [payment, setPayment] = useState(rule?.payment || '銀行轉帳')
  const [active, setActive] = useState(rule?.active ?? true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const sourceCurrency = availableAccounts.find(account => account.id === accountId)?.currency || 'TWD'
  const targetAccounts = availableAccounts.filter(account => account.id !== accountId && account.currency === sourceCurrency)
  const availableCategories = categories.filter(item => item.type === type && (!item.archived || item.id === rule?.category_id))
  function chooseType(value: Kind) {
    setType(value)
    setCategory(categories.find(item => item.type === value && !item.archived)?.id || '')
    if (value === 'transfer') setPayment('銀行轉帳')
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const amount = Number(data.get('amount'))
    setError('')
    if (!accountId) { setError('請先建立一個可用的資金帳戶。'); return }
    if (!(amount > 0)) { setError('金額需大於 0。'); return }
    if (type === 'transfer' && (!target || target === accountId)) { setError('請選擇不同的轉出與轉入帳戶。'); return }
    if (type !== 'transfer' && !category) { setError('請先建立並選擇收支分類。'); return }
    setBusy(true)
    const draft: RecurringDraft = { name: String(data.get('name')).trim(), type, amount, account_id: accountId, to_account_id: type === 'transfer' ? target : null, category_id: type === 'transfer' ? null : category, payment: type === 'transfer' ? '銀行轉帳' : payment, frequency: String(data.get('frequency')) as RecurringFrequency, start_date: String(data.get('start_date')), reminder_days: Number(data.get('reminder_days')), active }
    try { await onSave(draft, rule?.id); onClose() }
    catch (e) { setError((e as Error).message); setBusy(false) }
  }
  return <Dialog title={rule ? '編輯定期交易' : '建立定期交易'} onClose={() => { if (!busy) onClose() }} className="recurring-dialog"><form onSubmit={submit}>
    <label>{t('名稱')}<input autoFocus name="name" defaultValue={rule?.name || ''} placeholder={t('例如：房租、保險費、固定轉帳')} maxLength={60} required /></label>
    <div className="entry-type">{([{ type: 'expense', label: '支出', icon: ArrowUpRight }, { type: 'income', label: '收入', icon: ArrowDownLeft }, { type: 'transfer', label: '轉帳', icon: ArrowLeftRight }] as const).map(item => <button type="button" key={item.type} className={type === item.type ? 'selected' : ''} onClick={() => chooseType(item.type)}><item.icon size={16} />{t(item.label)}</button>)}</div>
    <label className="amount-label">{t('金額')} <span>{sourceCurrency}</span><div className="amount-input"><span>$</span><input name="amount" type="number" inputMode="decimal" step="0.01" min="0.01" max="999999999" placeholder={t('請輸入金額')} defaultValue={rule?.amount} required /></div></label>
    <div className={type === 'transfer' ? 'form-grid' : ''}><label>{t(type === 'transfer' ? '轉出帳戶' : '資金帳戶')}<select value={accountId} onChange={event => { if (target && accounts.find(item => item.id === target)?.currency !== (availableAccounts.find(item => item.id === event.target.value)?.currency || 'TWD')) setTarget(''); setAccountId(event.target.value) }} required><option value="" disabled>{t('選擇帳戶')}</option>{availableAccounts.map(account => <option key={account.id} value={account.id}>{accountLabel(account)} · {account.currency}{account.archived ? ` (${t('已封存')})` : ''}</option>)}</select></label>{type === 'transfer' && <label>{t('轉入帳戶')}<select value={target} onChange={event => setTarget(event.target.value)} required><option value="" disabled>{t('選擇帳戶')}</option>{targetAccounts.map(account => <option key={account.id} value={account.id}>{accountLabel(account)} · {account.currency}{account.archived ? ` (${t('已封存')})` : ''}</option>)}</select></label>}</div>
    {type === 'transfer' ? <p className="transfer-tip"><ArrowLeftRight size={17} />{t('轉帳只移動帳戶餘額，不計入收入或支出。手續費請另外記為支出。')}</p> : <CategoryPicker key={type} categories={availableCategories} selected={category} onSelect={setCategory} />}
    <div className="form-grid"><label>{t('頻率')}<select name="frequency" defaultValue={rule?.frequency || 'monthly'}>{Object.entries(frequencyLabels).map(([value, label]) => <option value={value} key={value}>{t(label)}</option>)}</select></label><label>{t('開始日期')}<input name="start_date" type="date" min="1900-01-01" max="9999-12-31" defaultValue={rule?.start_date || localDate()} required /></label></div>
    <div className="form-grid">{type !== 'transfer' && <label>{t('付款方式')}<select value={payment} onChange={event => setPayment(event.target.value)}>{['現金', '信用卡', '銀行轉帳', '電子支付'].map(value => <option key={value} value={value}>{t(value)}</option>)}</select></label>}<label>{t('提前提醒（天）')}<input name="reminder_days" type="number" inputMode="numeric" min="0" max="30" defaultValue={rule?.reminder_days ?? 3} required /></label></div>
    <label className="checkbox-label"><input type="checkbox" checked={active} onChange={event => setActive(event.target.checked)} /><span><strong>{t('啟用定期交易')}</strong><span>{t('暫停後不會出現在待處理提醒，也不會建立紀錄')}</span></span></label>
    <p className="field-hint">{t('這是提醒與快速記帳工具，不會自動扣款。到期後按下「記錄本期」，才會寫入帳本並把下次日期往後推。')}</p>
    {error && <div role="alert" className="error-message">{errorText(error)}</div>}
    <div className="dialog-actions"><button type="button" className="button secondary" disabled={busy} onClick={onClose}>{t('取消')}</button><button className="button primary" disabled={busy || !accountId || (type !== 'transfer' && !category) || (type === 'transfer' && !target)}>{busy ? <Loader2 size={16} className="spin" /> : <Check size={16} />}{rule ? t('儲存定期交易') : t('建立定期交易')}</button></div>
  </form></Dialog>
}

function statusText(rule: RecurringRule) {
  const state = recurringState(rule)
  const days = daysUntil(rule.next_due)
  if (state === 'paused') return t('已暫停')
  if (state === 'due') return days < 0 ? t('已逾期 {days} 天', { days: Math.abs(days) }) : t('今天到期')
  if (state === 'reminder') return t('{days} 天後到期', { days })
  return t('下次 {date}', { date: dateLabel(rule.next_due) })
}

function RecurringCard({ rule, account, targetAccount, category, busy, onEdit, onDelete, onPost, onSkip }: { rule: RecurringRule; account?: Account; targetAccount?: Account; category?: Category; busy: boolean; onEdit: () => void; onDelete: () => void; onPost: () => void; onSkip: () => void }) {
  const state = recurringState(rule)
  const Icon = kindIcons[rule.type]
  const currency = account?.currency || 'TWD'
  return <article className={`recurring-card is-${state}`}>
    <div className="recurring-card-top"><span className={`recurring-symbol ${rule.type}`}><Icon size={19} /></span><span className={`recurring-kind ${rule.type}`}>{t({ expense: '支出', income: '收入', transfer: '轉帳' }[rule.type])}</span><span className={`recurring-state ${state}`}><span />{statusText(rule)}</span><div className="recurring-card-actions"><button className="icon-button" aria-label={t('編輯定期交易 {name}', { name: rule.name })} onClick={onEdit}><Pencil size={15} /></button><button className="icon-button" aria-label={t('刪除定期交易 {name}', { name: rule.name })} onClick={onDelete}><Trash2 size={15} /></button></div></div>
    <h3>{rule.name}</h3>
    <p className="recurring-route">{account ? accountLabel(account) : t('找不到指定的資金帳戶')}{rule.type === 'transfer' && <><ArrowRight size={13} />{targetAccount ? accountLabel(targetAccount) : t('找不到指定的資金帳戶')}</>}</p>
    <div className="recurring-amounts"><strong className={rule.type}>{moneyIn(rule.amount, currency)}</strong><span>{t(frequencyLabels[rule.frequency])}</span></div>
    <div className="recurring-meta"><span><CalendarDays size={14} />{t('下次 {date}', { date: dateLabel(rule.next_due) })}</span>{category && <span>{t('分類：{category}', { category: categoryLabel(category) })}</span>}</div>
    <div className="recurring-foot"><span><Bell size={14} />{rule.active ? t('提前 {days} 天提醒', { days: rule.reminder_days }) : t('已暫停提醒')}</span><div className="recurring-actions"><button className="button secondary small" disabled={busy || !rule.active} onClick={onSkip}><SkipForward size={14} />{t('跳過本期')}</button><button className="button primary small" disabled={busy || !rule.active} onClick={onPost}>{busy ? <Loader2 size={14} className="spin" /> : <Check size={14} />}{t('記錄本期')}</button></div></div>
  </article>
}

export function RecurringPage({ store, notify }: { store: LedgerStore; notify: (message: string) => void }) {
  const [editor, setEditor] = useState<RecurringRule | 'new' | null>(null)
  const [deleting, setDeleting] = useState<RecurringRule | null>(null)
  const [skipping, setSkipping] = useState<RecurringRule | null>(null)
  const [busy, setBusy] = useState('')
  const [dialogBusy, setDialogBusy] = useState(false)
  const rules = [...store.recurring].sort((a, b) => Number(!a.active) - Number(!b.active) || a.next_due.localeCompare(b.next_due))
  const due = dueRecurring(store.recurring)
  const active = store.recurring.filter(rule => rule.active).length
  const hasAccount = store.accounts.some(account => !account.archived && account.kind !== 'stock')
  async function post(rule: RecurringRule) {
    setBusy(rule.id)
    try { await store.postRecurring(rule.id, rule.next_due); notify(t('已記錄「{name}」，下次日期已更新。', { name: rule.name })) }
    catch (e) { notify((e as Error).message) }
    finally { setBusy('') }
  }
  async function skip() {
    if (!skipping) return
    setDialogBusy(true)
    try { await store.skipRecurring(skipping.id, skipping.next_due); setSkipping(null); notify(t('已跳過「{name}」本期。', { name: skipping.name })) }
    catch (e) { notify((e as Error).message) }
    finally { setDialogBusy(false) }
  }
  async function remove() {
    if (!deleting) return
    setDialogBusy(true)
    try { await store.deleteRecurring(deleting.id); setDeleting(null); notify(t('已刪除定期交易')) }
    catch (e) { notify((e as Error).message) }
    finally { setDialogBusy(false) }
  }
  function create() {
    if (!hasAccount) { notify(t('請先建立一個可用的資金帳戶。')); return }
    setEditor('new')
  }
  return <section className="recurring-page">
    <div className="assets-banner recurring-banner"><div><span>{t('定期交易總覽')}</span><strong>{due ? t('{count} 筆待處理', { count: due }) : t('目前沒有待處理')}</strong><p>{t('房租、保險、固定轉帳，一次設定。到期前提醒你，確認後才寫入帳本。')}</p></div><CalendarClock size={46} strokeWidth={1} /></div>
    <div className="feature-toolbar"><div><h2>{t('我的定期交易')} <span>{rules.length}</span></h2><p>{t('共 {active} 筆啟用中；提醒與記錄都由你決定。', { active })}</p></div><button className="button primary" onClick={create}><Plus size={16} />{t('建立定期交易')}</button></div>
    {rules.length ? <div className="recurring-list">{rules.map(rule => <RecurringCard key={rule.id} rule={rule} account={store.accounts.find(account => account.id === rule.account_id)} targetAccount={store.accounts.find(account => account.id === rule.to_account_id)} category={store.categories.find(category => category.id === rule.category_id)} busy={busy === rule.id} onEdit={() => setEditor(rule)} onDelete={() => setDeleting(rule)} onPost={() => void post(rule)} onSkip={() => setSkipping(rule)} />)}</div>
      : <div className="panel empty-state recurring-empty"><div><Repeat2 size={27} /></div><h3>{t('還沒有定期交易')}</h3><p>{t('把每月固定的房租、保險、學貸或轉帳放進來，下次就不容易忘記。')}</p><button className="button primary" onClick={create}><Plus size={16} />{t('建立第一筆定期交易')}</button></div>}
    <Presence>{editor && <RecurringDialog rule={editor === 'new' ? null : editor} accounts={store.accounts} categories={store.categories} onClose={() => setEditor(null)} onSave={async (draft, id) => { await store.saveRecurring(draft, id); notify(id ? t('已更新定期交易') : t('已建立定期交易')) }} />}</Presence>
    <Presence>{skipping && <Dialog title="要跳過這一期嗎？" onClose={() => { if (!dialogBusy) setSkipping(null) }} className="small-dialog"><p className="delete-description"><span>{skipping.name}</span><strong>{dateLabel(skipping.next_due)}</strong></p><p className="muted">{t('跳過本期不會建立交易，下次日期會往後推。之後仍可手動記帳。')}</p><div className="dialog-actions"><button className="button secondary" disabled={dialogBusy} onClick={() => setSkipping(null)}>{t('保留本期')}</button><button className="button primary" disabled={dialogBusy} onClick={skip}>{dialogBusy ? <Loader2 size={16} className="spin" /> : <SkipForward size={16} />}{t('確認跳過')}</button></div></Dialog>}</Presence>
    <Presence>{deleting && <Dialog title="要刪除這筆定期交易嗎？" onClose={() => { if (!dialogBusy) setDeleting(null) }} className="small-dialog"><p className="delete-description"><span>{deleting.name}</span><strong>{moneyIn(deleting.amount, store.accounts.find(account => account.id === deleting.account_id)?.currency || 'TWD')}</strong></p><p className="muted">{t('刪除後只會移除提醒設定，不會刪除已建立的交易紀錄。')}</p><div className="dialog-actions"><button className="button secondary" disabled={dialogBusy} onClick={() => setDeleting(null)}>{t('保留定期交易')}</button><button className="button danger" disabled={dialogBusy} onClick={remove}>{dialogBusy ? <Loader2 size={16} className="spin" /> : <Trash2 size={16} />}{t('確認刪除')}</button></div></Dialog>}</Presence>
  </section>
}
