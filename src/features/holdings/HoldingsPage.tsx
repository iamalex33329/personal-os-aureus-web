import { useState, type FormEvent } from 'react'
import { ArrowDownLeft, ArrowUpRight, Check, Coins, Loader2, Pencil, Plus, Trash2, TrendingUp } from 'lucide-react'
import type { Account, StockAction, StockActionDraft, StockActionKind, StockTrade, StockTradeDraft, StockTradeSide } from '../../shared/types/models'
import type { LedgerStore } from '../../app/useLedgerData'
import { dateLabel, localDate } from '../../shared/lib/format'
import { moneyIn } from '../../shared/lib/currency'
import { Dialog } from '../../shared/ui/Dialog'
import { Presence } from '../../shared/ui/Presence'
import { errorText, t } from '../../shared/i18n/language'
import { accountLabel } from '../../shared/i18n/labels'
import './holdings.css'

function TradeDialog({ trade, accounts, defaultAccountId, onClose, onSave }: { trade: StockTrade | null; accounts: Account[]; defaultAccountId?: string; onClose: () => void; onSave: LedgerStore['saveStockTrade'] }) {
  const available = accounts.filter(account => account.kind === 'stock' && (!account.archived || account.id === trade?.account_id))
  const [accountId, setAccountId] = useState(trade?.account_id || defaultAccountId || available[0]?.id || '')
  const [side, setSide] = useState<StockTradeSide>(trade?.side || 'buy')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const account = accounts.find(item => item.id === accountId)
  const currency = account?.currency || 'TWD'
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const symbol = String(data.get('symbol')).trim().toUpperCase()
    const shares = Number(data.get('shares'))
    const settlement = Number(data.get('settlement_amount'))
    setError('')
    if (!accountId) { setError('請先建立股票帳戶。'); return }
    if (!symbol) { setError('請輸入股票代號。'); return }
    if (!Number.isInteger(shares) || shares <= 0) { setError('股數需為大於 0 的整數。'); return }
    if (!(settlement >= 0)) { setError('交割金額不可小於 0。'); return }
    const draft: StockTradeDraft = { account_id: accountId, symbol, side, shares, settlement_amount: settlement, trade_date: String(data.get('trade_date')), note: String(data.get('note') || '').trim() }
    setBusy(true)
    try { await onSave(draft, trade?.id); onClose() }
    catch (e) { setError((e as Error).message); setBusy(false) }
  }
  return <Dialog title={trade ? '編輯股票買賣' : '記錄股票買賣'} onClose={() => { if (!busy) onClose() }}><form onSubmit={submit}>
    <div className="form-grid">
      <label>{t('股票帳戶')}<select value={accountId} onChange={event => setAccountId(event.target.value)} required disabled={!available.length}>{available.map(item => <option value={item.id} key={item.id}>{accountLabel(item)} · {item.currency}</option>)}</select></label>
      <label>{t('買賣方向')}<select value={side} onChange={event => setSide(event.target.value as StockTradeSide)}><option value="buy">{t('買進')}</option><option value="sell">{t('賣出')}</option></select></label>
    </div>
    <div className="form-grid">
      <label>{t('股票代號')}<input autoFocus name="symbol" defaultValue={trade?.symbol || ''} placeholder={t('例如：2330.TW')} maxLength={20} pattern="[A-Za-z0-9.^=-]+" required /></label>
      <label>{t('股數')}<input name="shares" type="number" inputMode="numeric" step="1" min="1" max="1000000000" defaultValue={trade?.shares} required /></label>
    </div>
    <div className="form-grid">
      <label>{t('交割金額（{currency}）', { currency })}<input name="settlement_amount" type="number" inputMode="decimal" step="0.01" min="0" max="999999999" defaultValue={trade?.settlement_amount} placeholder="0.00" required /></label>
      <label>{t('成交日期')}<input name="trade_date" type="date" defaultValue={trade?.trade_date || localDate()} required /></label>
    </div>
    <label>{t('備註')} <span className="optional">{t('選填')}</span><input name="note" defaultValue={trade?.note || ''} placeholder={t('例如：定期定額')} maxLength={200} /></label>
    <p className="field-hint">{t('買進請填含手續費的總交割金額；賣出請填扣除手續費與證交稅後實際入帳的金額。系統會據此計算平均成本與損益。')}</p>
    {!available.length && <p className="field-hint">{t('目前沒有股票帳戶，請先到「資金帳戶」建立。')}</p>}
    {error && <div role="alert" className="error-message">{errorText(error)}</div>}
    <div className="dialog-actions"><button type="button" className="button secondary" disabled={busy} onClick={onClose}>{t('取消')}</button><button className="button primary" disabled={busy || !available.length}>{busy ? <Loader2 size={16} className="spin" /> : <Check size={16} />}{trade ? t('儲存買賣紀錄') : t('記錄買賣')}</button></div>
  </form></Dialog>
}

function ActionDialog({ action, accounts, defaultKind, defaultAccountId, onClose, onSave }: { action: StockAction | null; accounts: Account[]; defaultKind: StockActionKind; defaultAccountId?: string; onClose: () => void; onSave: LedgerStore['saveStockAction'] }) {
  const available = accounts.filter(account => account.kind === 'stock' && (!account.archived || account.id === action?.account_id))
  const [accountId, setAccountId] = useState(action?.account_id || defaultAccountId || available[0]?.id || '')
  const [kind, setKind] = useState<StockActionKind>(action?.kind || defaultKind)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const account = accounts.find(item => item.id === accountId)
  const currency = account?.currency || 'TWD'
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const symbol = String(data.get('symbol')).trim().toUpperCase()
    setError('')
    if (!accountId) { setError('請先建立股票帳戶。'); return }
    if (!symbol) { setError('請輸入股票代號。'); return }
    const draft: StockActionDraft = { account_id: accountId, symbol, kind, action_date: String(data.get('action_date')), note: String(data.get('note') || '').trim() }
    if (kind === 'opening') {
      const shares = Number(data.get('shares'))
      const averageCost = Number(data.get('average_cost'))
      if (!Number.isInteger(shares) || shares <= 0) { setError('期初持股股數需為大於 0 的整數。'); return }
      if (!(averageCost >= 0)) { setError('每股平均成本不可小於 0。'); return }
      draft.shares = shares
      draft.average_cost = averageCost
    } else if (kind === 'cash_dividend') {
      const amount = Number(data.get('cash_amount'))
      if (!(amount > 0)) { setError('現金股利金額需大於 0。'); return }
      draft.cash_amount = amount
    } else if (kind === 'stock_dividend') {
      const shares = Number(data.get('shares'))
      if (!Number.isInteger(shares) || shares <= 0) { setError('股票股利股數需為大於 0 的整數。'); return }
      draft.shares = shares
    } else {
      const from = Number(data.get('split_from'))
      const to = Number(data.get('split_to'))
      if (!Number.isInteger(from) || !Number.isInteger(to) || from <= 0 || to <= 0 || from === to) { setError('分割比例需為不同的正整數。'); return }
      draft.split_from = from
      draft.split_to = to
    }
    setBusy(true)
    try { await onSave(draft, action?.id); onClose() }
    catch (e) { setError((e as Error).message); setBusy(false) }
  }
  return <Dialog title={action ? '編輯持股異動' : '記錄持股異動'} onClose={() => { if (!busy) onClose() }}><form onSubmit={submit}>
    <div className="form-grid">
      <label>{t('股票帳戶')}<select value={accountId} onChange={event => setAccountId(event.target.value)} required disabled={!available.length}>{available.map(item => <option value={item.id} key={item.id}>{accountLabel(item)} · {item.currency}</option>)}</select></label>
      <label>{t('異動類型')}<select value={kind} onChange={event => setKind(event.target.value as StockActionKind)}><option value="opening">{t('期初持股')}</option><option value="cash_dividend">{t('現金股利')}</option><option value="stock_dividend">{t('股票股利')}</option><option value="split">{t('股票分割')}</option></select></label>
    </div>
    <div className="form-grid">
      <label>{t('股票代號')}<input autoFocus name="symbol" defaultValue={action?.symbol || ''} placeholder={t('例如：2330.TW')} maxLength={20} pattern="[A-Za-z0-9.^=-]+" required /></label>
      <label>{t('生效日期')}<input name="action_date" type="date" defaultValue={action?.action_date || localDate()} required /></label>
    </div>
    {kind === 'opening' && <div className="form-grid"><label>{t('持股股數')}<input name="shares" type="number" inputMode="numeric" step="1" min="1" max="1000000000" defaultValue={action?.kind === 'opening' ? action.shares : undefined} required /></label><label>{t('每股平均成本（{currency}）', { currency })}<input name="average_cost" type="number" inputMode="decimal" step="0.01" min="0" max="999999999" defaultValue={action?.kind === 'opening' ? action.average_cost : undefined} placeholder="0.00" required /></label></div>}
    {kind === 'cash_dividend' && <label>{t('現金股利金額（{currency}）', { currency })}<input name="cash_amount" type="number" inputMode="decimal" step="0.01" min="0.01" max="999999999" defaultValue={action?.cash_amount} placeholder="0.00" required /></label>}
    {kind === 'stock_dividend' && <label>{t('配發股數')}<input name="shares" type="number" inputMode="numeric" step="1" min="1" max="1000000000" defaultValue={action?.shares} required /></label>}
    {kind === 'split' && <div className="form-grid"><label>{t('分割前股數')}<input name="split_from" type="number" inputMode="numeric" step="1" min="1" max="1000" defaultValue={action?.split_from ?? 1} required /></label><label>{t('分割後股數')}<input name="split_to" type="number" inputMode="numeric" step="1" min="1" max="1000" defaultValue={action?.split_to ?? 2} required /></label></div>}
    <label>{t('備註')} <span className="optional">{t('選填')}</span><input name="note" defaultValue={action?.note || ''} placeholder={t('例如：年度配息')} maxLength={200} /></label>
    <p className="field-hint">{kind === 'opening' ? t('只輸入目前持股股數與每股平均成本。系統會以此作為起始成本，之後的買賣、股利與分割再往後接續。') : t('現金股利會計入已領股利，不影響持股成本；股票股利會增加股數並降低平均成本；分割會依比例調整股數，總成本不變。')}</p>
    {!available.length && <p className="field-hint">{t('目前沒有股票帳戶，請先到「資金帳戶」建立。')}</p>}
    {error && <div role="alert" className="error-message">{errorText(error)}</div>}
    <div className="dialog-actions"><button type="button" className="button secondary" disabled={busy} onClick={onClose}>{t('取消')}</button><button className="button primary" disabled={busy || !available.length}>{busy ? <Loader2 size={16} className="spin" /> : <Check size={16} />}{action ? t('儲存持股異動') : t('記錄異動')}</button></div>
  </form></Dialog>
}

function instrumentName(row: { symbol: string; name?: string }, accounts: Account[]) {
  return row.name && row.name !== row.symbol ? row.name : accounts.flatMap(account => account.holdings).find(holding => holding.symbol === row.symbol)?.name || row.symbol
}

function actionLabel(kind: StockActionKind) {
  return t({ opening: '期初持股', cash_dividend: '現金股利', stock_dividend: '股票股利', split: '股票分割' }[kind])
}

function HoldingsAccount({ account, onTrade, onOpening }: { account: Account; onTrade: () => void; onOpening: () => void }) {
  return <section className="holdings-account">
    <header>
      <div><span className="holdings-account-icon"><TrendingUp size={18} /></span><div><h3>{accountLabel(account)}</h3><p>{t('{count} 檔持股', { count: account.holdings.length })} · {account.currency}</p></div></div>
      <div className="holdings-account-value"><span>{t('目前市值')}</span><strong>{moneyIn(account.balance, account.currency)}</strong><em className={(account.realized_pnl || 0) >= 0 ? 'positive' : 'negative'}>{t('已實現 {amount}', { amount: moneyIn(account.realized_pnl || 0, account.currency) })}</em>{!!account.dividend_income && <em className="positive">{t('股利 {amount}', { amount: moneyIn(account.dividend_income, account.currency) })}</em>}</div>
    </header>
    {account.holdings.length ? <div className="holdings-table-wrap"><table className="holdings-table holdings-positions-table"><thead><tr><th>{t('股票')}</th><th>{t('股數')}</th><th>{t('平均成本')}</th><th>{t('現價')}</th><th>{t('市值')}</th><th>{t('未實現損益')}</th><th>{t('報酬率')}</th></tr></thead><tbody>{account.holdings.map(holding => <tr key={holding.symbol}><td><strong>{holding.name || holding.symbol}</strong><span>{holding.symbol}</span></td><td>{holding.shares.toLocaleString()}</td><td>{moneyIn(holding.average_cost, account.currency)}</td><td>{holding.available ? moneyIn(holding.price || 0, holding.currency || account.currency) : <span className="muted">{t('無報價')}</span>}</td><td>{moneyIn(holding.market_value, account.currency)}</td><td className={(holding.unrealized_pnl || 0) >= 0 ? 'positive' : 'negative'}>{holding.unrealized_pnl === null ? '—' : moneyIn(holding.unrealized_pnl, account.currency)}</td><td className={(holding.return_percent || 0) >= 0 ? 'positive' : 'negative'}>{holding.return_percent === null ? '—' : `${holding.return_percent > 0 ? '+' : ''}${holding.return_percent.toFixed(2)}%`}</td></tr>)}</tbody></table></div> : <div className="holdings-empty-account"><p>{t('這個帳戶還沒有持股。')}</p><div className="holdings-empty-actions"><button className="button secondary" onClick={onOpening}><Coins size={14} />{t('設定期初持股')}</button><button className="button secondary" onClick={onTrade}><Plus size={14} />{t('記錄第一筆買賣')}</button></div></div>}
  </section>
}

export function HoldingsPage({ store, notify }: { store: LedgerStore; notify: (message: string) => void }) {
  const [editor, setEditor] = useState<StockTrade | 'new' | null>(null)
  const [actionEditor, setActionEditor] = useState<StockAction | 'new' | null>(null)
  const [actionDefaultKind, setActionDefaultKind] = useState<StockActionKind>('cash_dividend')
  const [tradeAccountId, setTradeAccountId] = useState<string | undefined>()
  const [actionAccountId, setActionAccountId] = useState<string | undefined>()
  const [deleting, setDeleting] = useState<StockTrade | null>(null)
  const [actionDeleting, setActionDeleting] = useState<StockAction | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [actionDeleteBusy, setActionDeleteBusy] = useState(false)
  const stockAccounts = store.accounts.filter(account => account.kind === 'stock')
  const currencies = new Set(stockAccounts.map(account => account.currency))
  const singleCurrency = currencies.size <= 1
  const currency = [...currencies][0] || 'TWD'
  const market = singleCurrency ? stockAccounts.reduce((sum, account) => sum + account.balance, 0) : stockAccounts.reduce((sum, account) => sum + account.balance_twd, 0)
  const cost = singleCurrency ? stockAccounts.reduce((sum, account) => sum + account.holdings.reduce((total, holding) => total + holding.cost, 0), 0) : 0
  const unrealized = singleCurrency ? market - cost : null
  const realized = singleCurrency ? stockAccounts.reduce((sum, account) => sum + (account.realized_pnl || 0), 0) : null
  const dividends = singleCurrency ? stockAccounts.reduce((sum, account) => sum + (account.dividend_income || 0), 0) : null
  const holdingCount = stockAccounts.reduce((sum, account) => sum + account.holdings.length, 0)
  const deletingAccount = deleting ? store.accounts.find(account => account.id === deleting.account_id) : undefined
  const actionDeletingAccount = actionDeleting ? store.accounts.find(account => account.id === actionDeleting.account_id) : undefined
  function openNew(accountId?: string) {
    if (!stockAccounts.some(account => !account.archived)) { notify('請先建立一個未封存的股票帳戶。'); return }
    setTradeAccountId(accountId)
    setEditor('new')
  }
  function openAction(kind: StockActionKind = 'cash_dividend', accountId?: string) {
    if (!stockAccounts.some(account => !account.archived)) { notify('請先建立一個未封存的股票帳戶。'); return }
    setActionDefaultKind(kind)
    setActionAccountId(accountId)
    setActionEditor('new')
  }
  async function remove() {
    if (!deleting) return
    setDeleteBusy(true)
    try { await store.deleteStockTrade(deleting.id); setDeleting(null); notify('已刪除股票買賣紀錄') }
    catch (e) { notify((e as Error).message) }
    finally { setDeleteBusy(false) }
  }
  async function removeAction() {
    if (!actionDeleting) return
    setActionDeleteBusy(true)
    try { await store.deleteStockAction(actionDeleting.id); setActionDeleting(null); notify('已刪除持股異動') }
    catch (e) { notify((e as Error).message) }
    finally { setActionDeleteBusy(false) }
  }
  return <section className="holdings-page">
    <div className="assets-banner holdings-banner"><div><span>{t('投資組合總市值')} · {singleCurrency ? currency : 'TWD'}</span><strong>{moneyIn(market, singleCurrency ? currency : 'TWD')}</strong><p>{t('{accounts} 個股票帳戶 · {count} 檔持股', { accounts: stockAccounts.length, count: holdingCount })}{singleCurrency && unrealized !== null ? t(' · 未實現 {amount} · 已實現 {realized} · 股利 {dividends}', { amount: moneyIn(unrealized, currency), realized: moneyIn(realized || 0, currency), dividends: moneyIn(dividends || 0, currency) }) : ''}</p></div><TrendingUp size={46} strokeWidth={1} /></div>
    <div className="feature-toolbar"><div><h2>{t('我的持股')} <span>{holdingCount}</span></h2><p>{t('用買賣與持股異動管理持股，成交金額已包含手續費與稅費。')}</p></div><div className="toolbar-actions"><button className="button secondary" onClick={() => openAction('opening')}><Coins size={16} />{t('期初持股')}</button><button className="button secondary" onClick={() => openAction('cash_dividend')}><Coins size={16} />{t('股利／分割')}</button><button className="button primary" onClick={() => openNew()}><Plus size={16} />{t('記錄買賣')}</button></div></div>
    {stockAccounts.length ? <div className="holdings-accounts">{stockAccounts.map(account => <HoldingsAccount key={account.id} account={account} onTrade={() => openNew(account.id)} onOpening={() => openAction('opening', account.id)} />)}</div> : <div className="panel empty-state holdings-empty"><div><TrendingUp size={27} /></div><h3>{t('還沒有股票帳戶')}</h3><p>{t('先到「資金帳戶」建立股票帳戶，再回來設定期初持股或記錄買賣。')}</p></div>}
    <section className="trade-history"><div className="section-heading"><div><h2>{t('買賣紀錄')} <span>{store.stockTrades.length}</span></h2><p>{t('買進與賣出都會保留，刪除後成本與損益會重新計算。')}</p></div></div>
      {store.stockTrades.length ? <div className="holdings-table-wrap"><table className="holdings-table trade-table"><thead><tr><th>{t('日期')}</th><th>{t('帳戶')}</th><th>{t('股票')}</th><th>{t('方向')}</th><th>{t('股數')}</th><th>{t('交割金額')}</th><th>{t('備註')}</th><th /></tr></thead><tbody>{store.stockTrades.map(trade => { const account = store.accounts.find(item => item.id === trade.account_id); return <tr key={trade.id}><td>{dateLabel(trade.trade_date)}</td><td>{account ? accountLabel(account) : '—'}</td><td><strong>{instrumentName(trade, store.accounts)}</strong><span>{trade.symbol}</span></td><td><span className={`trade-side ${trade.side}`}>{trade.side === 'buy' ? <ArrowDownLeft size={12} /> : <ArrowUpRight size={12} />}{trade.side === 'buy' ? t('買進') : t('賣出')}</span></td><td>{trade.shares.toLocaleString()}</td><td>{moneyIn(trade.settlement_amount, account?.currency || 'TWD')}</td><td className="trade-note">{trade.note || '—'}</td><td><div className="trade-actions"><button className="icon-button" aria-label={t('編輯買賣紀錄')} onClick={() => setEditor(trade)}><Pencil size={14} /></button><button className="icon-button" aria-label={t('刪除買賣紀錄')} onClick={() => setDeleting(trade)}><Trash2 size={14} /></button></div></td></tr> })}</tbody></table></div> : <div className="trade-empty">{t('還沒有買賣紀錄，記錄第一筆成交後就會出現在這裡。')}</div>}
    </section>
    <section className="trade-history"><div className="section-heading"><div><h2>{t('其他持股紀錄')} <span>{store.stockActions.length}</span></h2><p>{t('期初持股、現金股利、股票股利與分割會依日期調整持股、成本與損益。')}</p></div></div>
      {store.stockActions.length ? <div className="holdings-table-wrap"><table className="holdings-table trade-table"><thead><tr><th>{t('日期')}</th><th>{t('帳戶')}</th><th>{t('股票')}</th><th>{t('類型')}</th><th>{t('內容')}</th><th>{t('備註')}</th><th /></tr></thead><tbody>{store.stockActions.map(action => { const account = store.accounts.find(item => item.id === action.account_id); return <tr key={action.id}><td>{dateLabel(action.action_date)}</td><td>{account ? accountLabel(account) : '—'}</td><td><strong>{instrumentName(action, store.accounts)}</strong><span>{action.symbol}</span></td><td><span className={`trade-side action-kind ${action.kind}`}>{actionLabel(action.kind)}</span></td><td>{action.kind === 'opening' ? t('{shares} 股 · 平均成本 {cost}', { shares: (action.shares || 0).toLocaleString(), cost: moneyIn(action.average_cost || 0, account?.currency || 'TWD') }) : action.kind === 'cash_dividend' ? moneyIn(action.cash_amount || 0, account?.currency || 'TWD') : action.kind === 'stock_dividend' ? t('+{shares} 股', { shares: (action.shares || 0).toLocaleString() }) : `${action.split_from} : ${action.split_to}`}</td><td className="trade-note">{action.note || '—'}</td><td><div className="trade-actions"><button className="icon-button" aria-label={t('編輯持股異動')} onClick={() => setActionEditor(action)}><Pencil size={14} /></button><button className="icon-button" aria-label={t('刪除持股異動')} onClick={() => setActionDeleting(action)}><Trash2 size={14} /></button></div></td></tr> })}</tbody></table></div> : <div className="trade-empty">{t('還沒有期初持股、股利或分割紀錄。')}</div>}
    </section>
    <Presence>{editor && <TradeDialog trade={editor === 'new' ? null : editor} accounts={store.accounts} defaultAccountId={tradeAccountId} onClose={() => setEditor(null)} onSave={async (draft, id) => { await store.saveStockTrade(draft, id); notify(id ? '已更新股票買賣紀錄' : '已記錄股票買賣') }} />}</Presence>
    <Presence>{actionEditor && <ActionDialog action={actionEditor === 'new' ? null : actionEditor} accounts={store.accounts} defaultKind={actionDefaultKind} defaultAccountId={actionAccountId} onClose={() => setActionEditor(null)} onSave={async (draft, id) => { await store.saveStockAction(draft, id); notify(id ? '已更新持股異動' : '已記錄持股異動') }} />}</Presence>
    <Presence>{deleting && <Dialog title="要刪除這筆買賣紀錄嗎？" onClose={() => { if (!deleteBusy) setDeleting(null) }} className="small-dialog"><p className="delete-description"><span>{instrumentName(deleting, store.accounts)} · {deleting.side === 'buy' ? t('買進') : t('賣出')}</span><strong>{moneyIn(deleting.settlement_amount, deletingAccount?.currency || 'TWD')}</strong></p><p className="muted">{t('刪除後無法復原，持股成本與損益會同步重新計算。若刪除買進紀錄會造成後續賣出超過持股，系統會阻擋刪除。')}</p><div className="dialog-actions"><button className="button secondary" disabled={deleteBusy} onClick={() => setDeleting(null)}>{t('保留紀錄')}</button><button className="button danger" disabled={deleteBusy} onClick={remove}>{deleteBusy ? <Loader2 size={16} className="spin" /> : <Trash2 size={16} />}{t('確認刪除')}</button></div></Dialog>}</Presence>
    <Presence>{actionDeleting && <Dialog title="要刪除這筆持股異動嗎？" onClose={() => { if (!actionDeleteBusy) setActionDeleting(null) }} className="small-dialog"><p className="delete-description"><span>{instrumentName(actionDeleting, store.accounts)} · {actionLabel(actionDeleting.kind)}</span><strong>{actionDeleting.kind === 'cash_dividend' ? moneyIn(actionDeleting.cash_amount || 0, actionDeletingAccount?.currency || 'TWD') : dateLabel(actionDeleting.action_date)}</strong></p><p className="muted">{t('刪除後無法復原，持股、成本與已領股利會同步重新計算。若會造成後續賣出超過持股，系統會阻擋刪除。')}</p><div className="dialog-actions"><button className="button secondary" disabled={actionDeleteBusy} onClick={() => setActionDeleting(null)}>{t('保留紀錄')}</button><button className="button danger" disabled={actionDeleteBusy} onClick={removeAction}>{actionDeleteBusy ? <Loader2 size={16} className="spin" /> : <Trash2 size={16} />}{t('確認刪除')}</button></div></Dialog>}</Presence>
  </section>
}
