import { useState, type FormEvent } from 'react'
import { Archive, ArrowLeftRight, Check, ChevronDown, ChevronRight, Eye, EyeOff, Landmark, Loader2, Pencil, Plus, TrendingUp, Wallet } from 'lucide-react'
import type { Account, AccountDraft, AccountKind, Currency } from '../../shared/types/models'
import type { LedgerStore } from '../../app/useLedgerData'
import { accountKindLabels, dateLabel, money } from '../../shared/lib/format'
import { currencies, currencyName, moneyIn } from '../../shared/lib/currency'
import { Dialog } from '../../shared/ui/Dialog'
import { Presence } from '../../shared/ui/Presence'
import { errorText, getLocale, t } from '../../shared/i18n/language'
import { accountLabel } from '../../shared/i18n/labels'
import './accounts.css'

const DEFAULT_GROUPS = ['日常', '儲蓄', '投資', '信用卡']
const UNGROUPED = '__ungrouped'
const HIDDEN_GROUP = '__hidden'

function AccountDialog({ account, groups, onClose, onSave }: { account: Account | null; groups: string[]; onClose: () => void; onSave: LedgerStore['saveAccount'] }) {
  const [initialLabels] = useState(() => ({ name: accountLabel(account || undefined), bank: account?.is_default ? t(account.bank_name) : account?.bank_name || '' }))
  const [kind, setKind] = useState<AccountKind>(account?.kind || 'bank')
  const [currency, setCurrency] = useState<Currency>(account?.currency || 'TWD')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const data = new FormData(e.currentTarget)
    setBusy(true); setError('')
    try {
      const enteredName = String(data.get('name')).trim()
      const enteredBank = String(data.get('bank_name') || '')
      const draft: AccountDraft = { name: account?.is_default && enteredName === initialLabels.name ? account.name : enteredName, kind, currency, bank_name: kind === 'stock' ? '' : account?.is_default && enteredBank === initialLabels.bank ? account.bank_name : enteredBank, last_four: kind === 'stock' ? '' : String(data.get('last_four') || ''), opening_balance: kind === 'stock' ? 0 : Number(data.get('opening_balance')), group: String(data.get('group') || '').trim(), hidden: data.get('hidden') === 'on', archived: data.get('archived') === 'on', exclude_from_net_worth: data.get('exclude_from_net_worth') === 'on' }
      await onSave(draft, account?.id); onClose()
    } catch (e) { setError((e as Error).message); setBusy(false) }
  }
  return <Dialog title={account ? '編輯資金帳戶' : '建立資金帳戶'} onClose={() => { if (!busy) onClose() }}><form onSubmit={submit}>
    <label>{t('帳戶名稱')}<input autoFocus name="name" defaultValue={initialLabels.name} placeholder={t('請輸入帳戶名稱')} maxLength={60} required /></label>
    <div className="form-grid"><label>{t('帳戶種類')}<select value={kind} onChange={e => setKind(e.target.value as AccountKind)}>{Object.entries(accountKindLabels).map(([value, label]) => <option value={value} key={value}>{t(label)}</option>)}</select></label><label>{t('幣別')}<select value={currency} onChange={e => setCurrency(e.target.value as Currency)}>{currencies.map(item => <option value={item.code} key={item.code}>{item.code} · {currencyName(item.code)}</option>)}</select></label></div>
    <label>{t('帳戶分類')} <span className="optional">{t('選填')}</span><input name="group" list="account-group-options" defaultValue={account?.group || ''} placeholder={t('例如：日常、儲蓄、投資')} maxLength={30} /><datalist id="account-group-options">{groups.map(group => <option value={group} key={group} />)}</datalist></label>
    {kind === 'stock' && <p className="field-hint">{t('股票買賣請到「持股」頁記錄；系統會依成交金額計算持股、成本與損益。股票市值會先換算為帳戶幣別，再計入儲蓄目標與淨資產。')}</p>}
    {kind !== 'cash' && kind !== 'stock' && <div className="form-grid"><label>{t('銀行／機構名稱')}<input name="bank_name" placeholder={t('請輸入機構名稱')} defaultValue={initialLabels.bank} maxLength={80} /></label><label>{t('帳號末四碼')} <span className="optional">{t('選填')}</span><input name="last_four" placeholder={t('請輸入末四碼')} inputMode="numeric" pattern="[0-9]{0,4}" maxLength={4} defaultValue={account?.last_four} /></label></div>}
    {kind !== 'stock' && <><label>{t('期初餘額（{currency}）', { currency })}<input name="opening_balance" type="number" inputMode="decimal" step="0.01" min="-999999999" max="999999999" defaultValue={account?.opening_balance ?? 0} required /></label><p className="field-hint">{t('期初餘額代表開始記帳前的金額，不列入收入。信用卡未繳金額請填負數。此處僅供手動記帳，不串接銀行。')}</p></>}
    {account && account.currency !== currency && <p className="field-hint">{t('已有紀錄或儲蓄目標的帳戶不可變更幣別，請建立新帳戶。')}</p>}
    {account && <label className="checkbox-label"><input name="archived" type="checkbox" defaultChecked={account.archived} /><span><strong>{t('封存帳戶')}</strong><span>{t('保留歷史與餘額，不再用於新交易')}</span></span></label>}
    <label className="checkbox-label"><input name="hidden" type="checkbox" defaultChecked={account?.hidden} /><span><strong>{t('隱藏於帳戶頁')}</strong><span>{t('仍可使用與交易，只是預設不在帳戶頁顯示')}</span></span></label>
    <label className="checkbox-label"><input name="exclude_from_net_worth" type="checkbox" defaultChecked={account?.exclude_from_net_worth} /><span><strong>{t('不計入淨資產')}</strong><span>{t('仍可交易，但不會列入淨資產')}</span></span></label>
    {error && <div role="alert" className="error-message">{errorText(error)}</div>}
    <div className="dialog-actions"><button type="button" className="button secondary" disabled={busy} onClick={onClose}>{t('取消')}</button><button className="button primary" disabled={busy}>{busy ? <Loader2 size={16} className="spin" /> : <Check size={16} />}{t('儲存帳戶')}</button></div>
  </form></Dialog>
}

function AccountCard({ account, onEdit }: { account: Account; onEdit: () => void }) {
  const stockCaption = account.holdings.map(holding => `${holding.name && holding.name !== holding.symbol ? `${holding.name} ` : ''}${holding.symbol} × ${holding.shares}`).join(' · ')
  return <article className={`account-card ${account.archived ? 'archived-card' : ''}`}><div className="account-top"><span className="account-symbol">{account.kind === 'cash' ? <Wallet size={20} /> : account.kind === 'stock' ? <TrendingUp size={20} /> : <Landmark size={20} />}</span><span className="subtle-tag">{t(accountKindLabels[account.kind])}</span>{account.currency !== 'TWD' && <span className="currency-tag">{account.currency}</span>}<button className="icon-button" aria-label={t('編輯帳戶{name}', { name: accountLabel(account) })} onClick={onEdit}><Pencil size={15} /></button></div><h3>{accountLabel(account)}{account.archived && <span className="archive-badge"><Archive size={11} />{t('已封存')}</span>}{account.hidden && <span className="archive-badge"><EyeOff size={11} />{t('已隱藏')}</span>}{account.exclude_from_net_worth && <span className="archive-badge"><EyeOff size={11} />{t('不計入淨資產')}</span>}</h3><p className="bank-caption">{account.kind === 'stock' ? stockCaption || t('尚未設定持股') : account.bank_name ? account.is_default ? t(account.bank_name) : account.bank_name : t('好好照顧你的每一筆')}{account.kind !== 'stock' && account.last_four ? ` · •••• ${account.last_four}` : ''}</p><div className="account-balance"><span>{t(account.kind === 'stock' ? '目前市值' : '目前餘額')}</span><strong>{moneyIn(account.balance, account.currency)}</strong></div>{account.currency !== 'TWD' && <div className="account-twd">{t('約 NT$ {amount}', { amount: money(account.balance_twd) })}</div>}{account.kind === 'stock' ? <div className={`account-quote ${account.quote_missing ? 'warning' : ''}`}>{account.quote_missing ? t('部分持股沒有報價，市值可能偏低。') : account.quote_as_of ? t('收盤價截至 {date}', { date: dateLabel(account.quote_as_of) }) : t('尚未取得收盤價')}{account.quote_stale ? ` · ${t('使用上次報價')}` : ''}</div> : <div className="account-opening">{t('期初餘額')} {moneyIn(account.opening_balance, account.currency)}</div>}</article>
}

function AccountGroupSection({ groupKey, name, accounts, collapsed, onToggle, onEdit }: { groupKey: string; name: string; accounts: Account[]; collapsed: boolean; onToggle: (key: string) => void; onEdit: (account: Account) => void }) {
  return <section className="account-group"><button type="button" className="account-group-heading" aria-expanded={!collapsed} onClick={() => onToggle(groupKey)}>{collapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}<span className="account-group-name">{name}</span><span className="account-group-count">{t('共 {count} 個帳戶', { count: accounts.length })}</span></button>{!collapsed && <div className="accounts-grid">{accounts.map(account => <AccountCard account={account} onEdit={() => onEdit(account)} key={account.id} />)}</div>}</section>
}

export function AccountsPage({ store, onTransfer, notify }: { store: LedgerStore; onTransfer: () => void; notify: (message: string) => void }) {
  const [editor, setEditor] = useState<Account | 'new' | null>(null)
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())
  const [showHidden, setShowHidden] = useState(false)
  const total = store.accounts.filter(a => !a.exclude_from_net_worth).reduce((sum, a) => sum + a.balance_twd, 0)
  const hasForeign = store.accounts.some(a => a.currency !== 'TWD')
  const rateTime = store.rates ? new Intl.DateTimeFormat(getLocale(), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(store.rates.fetched_at)) : ''
  const visibleAccounts = store.accounts.filter(a => !a.hidden)
  const hiddenAccounts = store.accounts.filter(a => a.hidden)
  const grouped = new Map<string, Account[]>()
  for (const account of visibleAccounts) {
    const key = account.group.trim() || UNGROUPED
    grouped.set(key, [...(grouped.get(key) || []), account])
  }
  const groups = [...grouped.entries()].map(([key, accounts]) => ({ key, name: key === UNGROUPED ? t('未分類') : key, accounts })).sort((a, b) => a.key === UNGROUPED ? 1 : b.key === UNGROUPED ? -1 : a.name.localeCompare(b.name, getLocale()))
  const groupOptions = [...new Set([...DEFAULT_GROUPS.map(group => t(group)), ...store.accounts.map(account => account.group.trim())])].filter(Boolean).sort((a, b) => a.localeCompare(b, getLocale()))
  function toggleGroup(key: string) {
    setCollapsed(current => { const next = new Set(current); next.has(key) ? next.delete(key) : next.add(key); return next })
  }
  return <section className="accounts-page"><div className="assets-banner"><div><span>{t('淨資產 · TWD')}</span><strong>NT$ {money(total)}</strong><p>{t('包含封存帳戶；標記為不計入淨資產的帳戶不會列入。外幣帳戶與股票市值以目前匯率換算為 TWD。轉帳不影響淨資產，含未來日期紀錄。')}</p></div><Wallet size={46} strokeWidth={1} /></div>
    {hasForeign && store.rates && <p className="rate-note">{store.rates.stale ? t('目前使用上次取得的匯率，更新於 {time}。', { time: rateTime }) : t('外幣匯率由 {provider} 提供，更新於 {time}。', { provider: store.rates.provider, time: rateTime })}</p>}
    <div className="feature-toolbar"><div><h2>{t('我的資金帳戶')} <span>{store.accounts.length}</span></h2><p>{t('用分類整理帳戶，不常看的先收起來。')}</p></div><div className="toolbar-actions"><button className="button secondary" onClick={onTransfer} disabled={store.accounts.filter(a => !a.archived && a.kind !== 'stock').length < 2}><ArrowLeftRight size={15} />{t('帳戶轉帳')}</button><button className="button primary" onClick={() => setEditor('new')}><Plus size={16} />{t('建立帳戶')}</button></div></div>
    {hiddenAccounts.length > 0 && <div className="accounts-visibility"><button type="button" className="button secondary" aria-expanded={showHidden} onClick={() => setShowHidden(value => !value)}>{showHidden ? <EyeOff size={14} /> : <Eye size={14} />}{showHidden ? t('收起隱藏帳戶') : t('顯示隱藏帳戶（{count}）', { count: hiddenAccounts.length })}</button></div>}
    <div className="account-groups">{groups.map(group => <AccountGroupSection groupKey={group.key} name={group.name} accounts={group.accounts} collapsed={collapsed.has(group.key)} onToggle={toggleGroup} onEdit={setEditor} key={group.key} />)}{showHidden && hiddenAccounts.length > 0 && <AccountGroupSection groupKey={HIDDEN_GROUP} name={t('已隱藏帳戶')} accounts={hiddenAccounts} collapsed={collapsed.has(HIDDEN_GROUP)} onToggle={toggleGroup} onEdit={setEditor} />}</div>
    {visibleAccounts.length === 0 && !showHidden && <p className="accounts-empty">{t('目前沒有顯示中的帳戶。')}</p>}
    <Presence>{editor && <AccountDialog account={editor === 'new' ? null : editor} groups={groupOptions} onClose={() => setEditor(null)} onSave={async (draft, id) => { await store.saveAccount(draft, id); notify(id ? '已更新資金帳戶' : '已建立資金帳戶') }} />}</Presence>
  </section>
}
