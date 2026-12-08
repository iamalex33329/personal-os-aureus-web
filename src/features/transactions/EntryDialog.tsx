import { useState, type FormEvent } from 'react'
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Check, Loader2 } from 'lucide-react'
import type { Account, Category, Draft, Entry, Kind } from '../../shared/types/models'
import { currentMonth, localDate } from '../../shared/lib/format'
import { Dialog } from '../../shared/ui/Dialog'
import { CategoryPicker } from '../../shared/ui/CategoryPicker'
import { errorText, t } from '../../shared/i18n/language'
import { accountLabel } from '../../shared/i18n/labels'

export function EntryDialog({ entry, initialType, accounts, categories, month, onClose, onSave }: { entry: Entry | null; initialType: Kind; accounts: Account[]; categories: Category[]; month: string; onClose: () => void; onSave: (draft: Draft, id?: string) => Promise<void> }) {
  const [initialNote] = useState(() => entry?.demo_note ? t(entry.note) : entry?.note || '')
  const [type, setType] = useState<Kind>(entry?.type || initialType)
  const [category, setCategory] = useState(entry?.category_id || categories.find(c => c.type === initialType && !c.archived)?.id || '')
  const [source, setSource] = useState(entry?.account_id || accounts.find(a => a.kind !== 'stock' && !a.archived)?.id || '')
  const [target, setTarget] = useState(entry?.to_account_id || '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const availableAccounts = accounts.filter(a => a.kind !== 'stock' && (!a.archived || a.id === entry?.account_id || a.id === entry?.to_account_id))
  const availableCategories = categories.filter(c => c.type === type && (!c.archived || c.id === entry?.category_id))
  const sourceCurrency = availableAccounts.find(a => a.id === source)?.currency || 'TWD'
  const targetAccounts = availableAccounts.filter(a => a.id !== source && a.currency === sourceCurrency)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const fields = new FormData(e.currentTarget)
    setBusy(true); setError('')
    try {
      if (type === 'transfer' && (!target || target === source)) throw new Error('請選擇不同的轉出與轉入帳戶。')
      if (type === 'transfer' && accounts.find(a => a.id === target)?.currency !== sourceCurrency) throw new Error('轉出與轉入帳戶的幣別必須相同。')
      if (type !== 'transfer' && !category) throw new Error('請先建立並選擇收支分類。')
      const note = String(fields.get('note'))
      await onSave({ type, category_id: type === 'transfer' ? null : category, account_id: source, to_account_id: type === 'transfer' ? target : null, amount: Number(fields.get('amount')), date: String(fields.get('date')), note: entry?.demo_note && note === initialNote ? entry.note : note, payment: type === 'transfer' ? '銀行轉帳' : String(fields.get('payment')) }, entry?.id)
    } catch (e) { setError((e as Error).message); setBusy(false) }
  }
  function chooseType(value: Kind) { setType(value); setCategory(categories.find(c => c.type === value && !c.archived)?.id || '') }
  return <Dialog title={entry ? '編輯這筆日常' : type === 'transfer' ? '在帳戶之間，移動資金。' : '記下一筆日常'} onClose={() => { if (!busy) onClose() }} className="entry-dialog"><form onSubmit={submit}><div className="entry-form-fields">
    <div className="entry-type">{([{ type: 'expense', label: '支出', icon: ArrowUpRight }, { type: 'income', label: '收入', icon: ArrowDownLeft }, { type: 'transfer', label: '轉帳', icon: ArrowLeftRight }] as const).map(item => <button type="button" key={item.type} className={type === item.type ? 'selected' : ''} onClick={() => chooseType(item.type)}><item.icon size={16} />{t(item.label)}</button>)}</div>
    <label className="amount-label">{t('金額')} <span>{sourceCurrency}</span><div className="amount-input"><span>$</span><input autoFocus name="amount" type="number" inputMode="decimal" step="0.01" min="0.01" max="999999999" placeholder={t('請輸入金額')} defaultValue={entry?.amount} required /></div></label>
    <div className={type === 'transfer' ? 'form-grid' : ''}><label>{t(type === 'transfer' ? '轉出帳戶' : '資金帳戶')}<select name="account_id" aria-label={t(type === 'transfer' ? '轉出帳戶' : '資金帳戶')} value={source} onChange={e => { const next = availableAccounts.find(a => a.id === e.target.value); if (target && accounts.find(a => a.id === target)?.currency !== (next?.currency || 'TWD')) setTarget(''); setSource(e.target.value) }} required><option value="" disabled>{t('選擇帳戶')}</option>{availableAccounts.map(a => <option key={a.id} value={a.id}>{accountLabel(a)} · {a.currency}{a.archived ? ` (${t('已封存')})` : ''}</option>)}</select></label>{type === 'transfer' && <label>{t('轉入帳戶')}<select name="to_account_id" aria-label={t('轉入帳戶')} value={target} onChange={e => setTarget(e.target.value)} required><option value="" disabled>{t('選擇帳戶')}</option>{targetAccounts.map(a => <option key={a.id} value={a.id}>{accountLabel(a)} · {a.currency}{a.archived ? ` (${t('已封存')})` : ''}</option>)}</select></label>}</div>
    {type === 'transfer' ? <p className="transfer-tip"><ArrowLeftRight size={17} />{t('轉帳只移動帳戶餘額，不計入收入或支出。手續費請另外記為支出。')}</p> : <CategoryPicker key={type} categories={availableCategories} selected={category} onSelect={setCategory} />}
    <div className="form-grid entry-payment-fields"><label>{t('日期')}<input name="date" type="date" min="1900-01-01" max="9999-12-31" defaultValue={entry?.date || (month === currentMonth() ? localDate() : `${month}-01`)} required /></label>{type !== 'transfer' && <label>{t('付款方式')}<select name="payment" aria-label={t('付款方式')} defaultValue={entry?.payment || '現金'}>{['現金', '信用卡', '銀行轉帳', '電子支付'].map(p => <option key={p} value={p}>{t(p)}</option>)}</select></label>}</div>
    <label>{t('備註')} <span className="optional">{t('選填')}</span><input name="note" placeholder={t('請輸入交易備註')} maxLength={200} defaultValue={initialNote} /></label>
    {error && <div className="error-message" role="alert">{errorText(error)}</div>}</div>        <div className="dialog-actions"><button type="button" className="button secondary" disabled={busy} onClick={onClose}>{t('取消')}</button><button className="button primary" disabled={busy || !source || (type !== 'transfer' && !category) || (type === 'transfer' && !target)}>{busy ? <Loader2 className="spin" size={17} /> : <Check size={17} />}{t(entry ? '儲存變更' : type === 'transfer' ? '確認轉帳' : '儲存這筆記帳')}</button></div>
  </form></Dialog>
}
