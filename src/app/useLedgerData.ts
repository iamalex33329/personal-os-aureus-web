import { useEffect, useState } from 'react'
import { api, ApiError, download, downloadBlob } from '../shared/api/client'
import { balances, demoData, demoQuotes, stockPositions, summarize } from '../features/demo/data'
import type { Account, AccountDraft, Category, CategoryDraft, Draft, Entry, Filters, Goal, GoalDraft, LineSettings, Page, Rates, RecurringDraft, RecurringPost, RecurringRule, StockAction, StockActionDraft, StockTrade, StockTradeDraft, Summary } from '../shared/types/models'
import { accountLabel, categoryLabel, entryLabel } from '../shared/i18n/labels'
import { getLanguage, t } from '../shared/i18n/language'
import { useI18n } from '../shared/i18n/useI18n'
import { nextOccurrence } from '../shared/lib/recurrence'

const emptySummary: Summary = { income: 0, expense: 0, balance: 0, count: 0, transfer_count: 0, categories: [], daily: [] }
const emptyPage: Page = { items: [], total: 0, page: 1, page_size: 10 }
const newId = () => crypto.randomUUID().replaceAll('-', '').slice(0, 24)

export function useLedgerData(isDemo: boolean, filters: Filters, onUnauthorized: (message: string) => void) {
  const { language } = useI18n()
  const [demo, setDemo] = useState(demoData)
  const [accounts, setAccounts] = useState<Account[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [recurring, setRecurring] = useState<RecurringRule[]>([])
  const [stockTrades, setStockTrades] = useState<StockTrade[]>([])
  const [stockActions, setStockActions] = useState<StockAction[]>([])
  const [records, setRecords] = useState<Page>(emptyPage)
  const [summary, setSummary] = useState<Summary>(emptySummary)
  const [rates, setRates] = useState<Rates | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const reload = () => setRevision(r => r + 1)
  const { month, kind, category, account_id, q, page } = filters

  useEffect(() => {
    let alive = true
    const abort = new AbortController()
    setLoading(true); setError('')
    async function load() {
      try {
        if (isDemo) {
          setRates(null)
          const named = demo.entries.map(e => ({ ...e, category: demo.categories.find(c => c.id === e.category_id)?.name || '帳戶轉帳', account_name: demo.accounts.find(a => a.id === e.account_id)?.name || '', to_account_name: demo.accounts.find(a => a.id === e.to_account_id)?.name || '' }))
          const monthRows = named.filter(r => r.date.startsWith(month))
          const rows = monthRows.filter(r => (!kind || r.type === kind) && (!category || r.category_id === category) && (!account_id || r.account_id === account_id || r.to_account_id === account_id) && (!q || [r.note, r.category, r.payment, r.account_name, r.to_account_name, entryLabel(r, demo.categories), categoryLabel(demo.categories.find(c => c.id === r.category_id)), accountLabel(demo.accounts.find(a => a.id === r.account_id)), accountLabel(demo.accounts.find(a => a.id === r.to_account_id)), t(r.payment)].join(' ').toLowerCase().includes(q.toLowerCase()))).sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at))
          setAccounts(balances(demo.accounts, named, demo.stockTrades, demo.stockActions)); setCategories(demo.categories); setGoals(demo.goals); setRecurring(demo.recurring); setStockTrades(demo.stockTrades); setStockActions(demo.stockActions)
          setSummary(summarize(monthRows)); setRecords({ items: rows.slice((page - 1) * 10, page * 10), total: rows.length, page, page_size: 10 })
        } else {
          const params = new URLSearchParams({ month, page: String(page), q })
          if (kind) params.set('kind', kind)
          if (category) params.set('category', category)
          if (account_id) params.set('account_id', account_id)
          const options = { signal: abort.signal }
          const [a, c, g, rc, st, sa, s, r] = await Promise.all([api<Account[]>('/accounts', options), api<Category[]>('/categories', options), api<Goal[]>('/goals', options), api<RecurringRule[]>('/recurring', options), api<StockTrade[]>('/stock-trades', options), api<StockAction[]>('/stock-actions', options), api<Summary>(`/dashboard?month=${month}`, options), api<Page>(`/transactions?${params}`, options)])
          if (alive) {
            setAccounts(a); setCategories(c); setGoals(g); setRecurring(rc); setStockTrades(st); setStockActions(sa); setSummary(s); setRecords(r)
            if (a.some(account => account.currency !== 'TWD')) {
              void api<Rates>('/rates', options).then(rt => { if (alive) setRates(rt) }).catch(() => {})
            } else setRates(null)
          }
        }
      } catch (e) {
        if (alive) {
          if (e instanceof ApiError && e.status === 401) onUnauthorized(e.message)
          else setError((e as Error).message)
        }
      } finally { if (alive) setLoading(false) }
    }
    void load()
    return () => { alive = false; abort.abort() }
  }, [isDemo, demo, month, kind, category, account_id, q, page, revision, onUnauthorized, language])

  async function saveEntry(draft: Draft, identifier?: string) {
    if (isDemo) {
      const old = demo.entries.find(e => e.id === identifier)
      const account = demo.accounts.find(a => a.id === draft.account_id)
      const record: Entry = { ...draft, id: identifier || newId(), amount_cents: Math.round(draft.amount * 100), currency: account?.currency || 'TWD', category: '', account_name: '', to_account_name: '', created_at: old?.created_at || new Date().toISOString(), updated_at: new Date().toISOString(), demo_note: !!old?.demo_note && old.note === draft.note }
      setDemo(d => ({ ...d, entries: identifier ? d.entries.map(e => e.id === identifier ? record : e) : [record, ...d.entries] }))
    } else await api(identifier ? `/transactions/${identifier}` : '/transactions', { method: identifier ? 'PUT' : 'POST', body: JSON.stringify(draft) })
    reload()
  }
  async function deleteEntry(identifier: string) {
    if (isDemo) setDemo(d => ({ ...d, entries: d.entries.filter(e => e.id !== identifier) }))
    else await api(`/transactions/${identifier}`, { method: 'DELETE' })
    reload()
  }
  async function saveAccount(draft: AccountDraft, identifier?: string) {
    if (isDemo) {
      const old = demo.accounts.find(a => a.id === identifier)
      if (old && old.currency !== draft.currency && demo.goals.some(g => g.account_id === identifier)) throw new ApiError('已有儲蓄目標的帳戶不可變更幣別，請先刪除目標或建立新帳戶。', 422)
      if (old && old.currency !== draft.currency && [...demo.stockTrades, ...demo.stockActions].some(row => row.account_id === identifier)) throw new ApiError('已有股票紀錄的帳戶不可變更幣別，請建立新帳戶。', 422)
      if (old?.kind === 'stock' && draft.kind !== 'stock' && [...demo.stockTrades, ...demo.stockActions].some(row => row.account_id === identifier)) throw new ApiError('已有股票紀錄的帳戶不可變更為其他種類，請建立新帳戶。', 422)
      const openingCents = draft.kind === 'stock' ? 0 : Math.round(draft.opening_balance * 100)
      const record: Account = { ...draft, holdings: [], id: identifier || newId(), opening_balance_cents: openingCents, balance: old?.balance || 0, balance_cents: old?.balance_cents || 0, balance_twd: old?.balance_twd || 0, opening_balance_twd: openingCents / 100, quote_missing: old?.quote_missing, quote_stale: old?.quote_stale, quote_as_of: old?.quote_as_of, created_at: old?.created_at || new Date().toISOString(), is_default: !!old?.is_default && old.name === draft.name }
      setDemo(d => ({ ...d, accounts: identifier ? d.accounts.map(a => a.id === identifier ? record : a) : [...d.accounts, record] }))
    } else await api(identifier ? `/accounts/${identifier}` : '/accounts', { method: identifier ? 'PUT' : 'POST', body: JSON.stringify(draft) })
    reload()
  }
  function validateDemoPortfolio(trades: StockTrade[], actions: StockAction[]) {
    try { stockPositions(trades, actions) }
    catch (e) { throw new ApiError((e as Error).message, 422) }
  }
  async function saveStockTrade(draft: StockTradeDraft, identifier?: string) {
    if (isDemo) {
      const old = demo.stockTrades.find(trade => trade.id === identifier)
      const record: StockTrade = { ...draft, id: identifier || newId(), name: demoQuotes[draft.symbol]?.name || draft.symbol, settlement_cents: Math.round(draft.settlement_amount * 100), created_at: old?.created_at || new Date().toISOString(), updated_at: new Date().toISOString() }
      const nextTrades = identifier ? demo.stockTrades.map(trade => trade.id === identifier ? record : trade) : [record, ...demo.stockTrades]
      validateDemoPortfolio(nextTrades, demo.stockActions)
      setDemo(d => ({ ...d, stockTrades: nextTrades }))
    } else await api(identifier ? `/stock-trades/${identifier}` : '/stock-trades', { method: identifier ? 'PUT' : 'POST', body: JSON.stringify(draft) })
    reload()
  }
  async function deleteStockTrade(identifier: string) {
    if (isDemo) {
      const nextTrades = demo.stockTrades.filter(trade => trade.id !== identifier)
      validateDemoPortfolio(nextTrades, demo.stockActions)
      setDemo(d => ({ ...d, stockTrades: nextTrades }))
    } else await api(`/stock-trades/${identifier}`, { method: 'DELETE' })
    reload()
  }
  async function saveStockAction(draft: StockActionDraft, identifier?: string) {
    if (isDemo) {
      const old = demo.stockActions.find(action => action.id === identifier)
      const record: StockAction = { ...draft, id: identifier || newId(), name: demoQuotes[draft.symbol]?.name || draft.symbol, cash_cents: draft.kind === 'cash_dividend' ? Math.round((draft.cash_amount || 0) * 100) : undefined, cost_cents: draft.kind === 'opening' ? Math.round((draft.average_cost || 0) * 100) * (draft.shares || 0) : undefined, created_at: old?.created_at || new Date().toISOString(), updated_at: new Date().toISOString() }
      const nextActions = identifier ? demo.stockActions.map(action => action.id === identifier ? record : action) : [record, ...demo.stockActions]
      validateDemoPortfolio(demo.stockTrades, nextActions)
      setDemo(d => ({ ...d, stockActions: nextActions }))
    } else await api(identifier ? `/stock-actions/${identifier}` : '/stock-actions', { method: identifier ? 'PUT' : 'POST', body: JSON.stringify(draft) })
    reload()
  }
  async function deleteStockAction(identifier: string) {
    if (isDemo) {
      const nextActions = demo.stockActions.filter(action => action.id !== identifier)
      validateDemoPortfolio(demo.stockTrades, nextActions)
      setDemo(d => ({ ...d, stockActions: nextActions }))
    } else await api(`/stock-actions/${identifier}`, { method: 'DELETE' })
    reload()
  }
  async function saveGoal(draft: GoalDraft, identifier?: string) {
    if (isDemo) {
      if (demo.goals.some(g => g.account_id === draft.account_id && g.id !== identifier)) throw new ApiError('此帳戶已有儲蓄目標，請先刪除或改用其他帳戶。', 409)
      const old = demo.goals.find(g => g.id === identifier)
      const record: Goal = { ...draft, id: identifier || newId(), target_amount_cents: Math.round(draft.target_amount * 100), created_at: old?.created_at || new Date().toISOString() }
      setDemo(d => ({ ...d, goals: identifier ? d.goals.map(g => g.id === identifier ? record : g) : [...d.goals, record] }))
    } else await api(identifier ? `/goals/${identifier}` : '/goals', { method: identifier ? 'PUT' : 'POST', body: JSON.stringify(draft) })
    reload()
  }
  async function deleteGoal(identifier: string) {
    if (isDemo) setDemo(d => ({ ...d, goals: d.goals.filter(g => g.id !== identifier) }))
    else await api(`/goals/${identifier}`, { method: 'DELETE' })
    reload()
  }
  async function saveRecurring(draft: RecurringDraft, identifier?: string) {
    if (isDemo) {
      const old = demo.recurring.find(rule => rule.id === identifier)
      const nextDue = old && old.start_date === draft.start_date ? old.next_due : draft.start_date
      const record: RecurringRule = { ...draft, id: identifier || newId(), amount_cents: Math.round(draft.amount * 100), next_due: nextDue, created_at: old?.created_at || new Date().toISOString(), updated_at: new Date().toISOString() }
      setDemo(d => ({ ...d, recurring: identifier ? d.recurring.map(rule => rule.id === identifier ? record : rule) : [...d.recurring, record] }))
    } else await api(identifier ? `/recurring/${identifier}` : '/recurring', { method: identifier ? 'PUT' : 'POST', body: JSON.stringify(draft) })
    reload()
  }
  async function deleteRecurring(identifier: string) {
    if (isDemo) setDemo(d => ({ ...d, recurring: d.recurring.filter(rule => rule.id !== identifier) }))
    else await api(`/recurring/${identifier}`, { method: 'DELETE' })
    reload()
  }
  async function postRecurring(identifier: string, dueDate: string) {
    if (isDemo) {
      const rule = demo.recurring.find(item => item.id === identifier)
      if (!rule || !rule.active) throw new ApiError('此定期交易已暫停，請先啟用。', 409)
      if (rule.next_due !== dueDate) throw new ApiError('此期已處理或日期已變更，請重新載入。', 409)
      const account = demo.accounts.find(item => item.id === rule.account_id)
      const nextDue = nextOccurrence(rule.next_due, rule.frequency, rule.start_date)
      const transaction: Entry = { type: rule.type, amount: rule.amount, amount_cents: rule.amount_cents, account_id: rule.account_id, to_account_id: rule.to_account_id, category_id: rule.category_id, date: dueDate, note: rule.name, payment: rule.payment, id: newId(), currency: account?.currency || 'TWD', category: '', account_name: '', to_account_name: '', created_at: new Date().toISOString(), updated_at: new Date().toISOString() }
      const updated = { ...rule, next_due: nextDue, updated_at: new Date().toISOString() }
      setDemo(d => ({ ...d, entries: [transaction, ...d.entries], recurring: d.recurring.map(item => item.id === identifier ? updated : item) }))
      reload()
      return { rule: updated, transaction } satisfies RecurringPost
    }
    const result = await api<RecurringPost>(`/recurring/${identifier}/post`, { method: 'POST', body: JSON.stringify({ due_date: dueDate }) })
    reload()
    return result
  }
  async function skipRecurring(identifier: string, dueDate: string) {
    if (isDemo) {
      const rule = demo.recurring.find(item => item.id === identifier)
      if (!rule || !rule.active) throw new ApiError('此定期交易已暫停，請先啟用。', 409)
      if (rule.next_due !== dueDate) throw new ApiError('此期已處理或日期已變更，請重新載入。', 409)
      const nextDue = nextOccurrence(rule.next_due, rule.frequency, rule.start_date)
      setDemo(d => ({ ...d, recurring: d.recurring.map(item => item.id === identifier ? { ...item, next_due: nextDue, updated_at: new Date().toISOString() } : item) }))
    } else await api(`/recurring/${identifier}/skip`, { method: 'POST', body: JSON.stringify({ due_date: dueDate }) })
    reload()
  }
  async function saveCategory(draft: CategoryDraft, identifier?: string) {
    if (isDemo) {
      if (demo.categories.some(c => c.id !== identifier && c.type === draft.type && c.name === draft.name)) throw new Error('此收支分類已存在。')
      const old = demo.categories.find(c => c.id === identifier)
      const record: Category = { ...draft, id: identifier || newId(), created_at: old?.created_at || new Date().toISOString(), is_default: !!old?.is_default && old.name === draft.name }
      setDemo(d => ({ ...d, categories: identifier ? d.categories.map(c => c.id === identifier ? record : c) : [...d.categories, record] }))
    } else await api(identifier ? `/categories/${identifier}` : '/categories', { method: identifier ? 'PUT' : 'POST', body: JSON.stringify(draft) })
    reload()
  }
  async function deleteCategory(identifier: string) {
    if (isDemo) {
      if (!demo.categories.some(c => c.id === identifier)) throw new Error('找不到這個分類。')
      if (demo.entries.some(entry => entry.category_id === identifier)) throw new ApiError('此分類已有收支紀錄，請先將紀錄改用其他分類，或改為封存。', 409)
      setDemo(data => ({ ...data, categories: data.categories.filter(c => c.id !== identifier) }))
    } else await api(`/categories/${identifier}`, { method: 'DELETE' })
    reload()
  }
  async function saveLineSettings(draft: LineSettings) {
    if (isDemo) return
    await api('/auth/line', { method: 'POST', body: JSON.stringify(draft) })
    reload()
  }
  async function importData(file: File) {
    const text = await file.text()
    let payload: unknown
    try { payload = JSON.parse(text) } catch { throw new Error('JSON 檔案格式不正確，請確認後再試。') }
    if (isDemo) {
      const root = (payload && typeof payload === 'object') ? (payload as any) : {}
      const data = (root.data && typeof root.data === 'object') ? root.data : root
      const arr = (v: unknown) => Array.isArray(v) ? v : []
      const accountsIn = arr(data.accounts)
      const categoriesIn = arr(data.categories)
      const transactionsIn = arr(data.transactions)
      const goalsIn = arr(data.goals)
      const recurringIn = arr(data.recurring)
      const summary = { accounts: { created: 0, skipped: 0 }, categories: { created: 0, skipped: 0 }, transactions: { created: 0, skipped: 0 }, goals: { created: 0, skipped: 0 }, recurring: { created: 0, skipped: 0 } }
      setDemo(d => {
        const accountMap = new Map<string, string>()
        const categoryMap = new Map<string, string>()
        const accounts = [...d.accounts]
        const categories = [...d.categories]
        const entries = [...d.entries]
        const goals = [...d.goals]
        const recurring = [...d.recurring]
        for (const r of accountsIn as any[]) {
          const name = String(r?.name || '').trim(); const kind = String(r?.kind || 'cash')
          if (!name || !['cash','bank','ewallet','credit','stock'].includes(kind)) continue
          const oldId = r?.id != null ? String(r.id) : ''
          const currency = String(r?.currency || 'TWD').toUpperCase().slice(0,3) as Account['currency']
          const opening = Math.round(Number(r?.opening_balance_cents ?? (Number(r?.opening_balance ?? 0) * 100)) || 0)
          const ex = accounts.find(a => a.name === name && a.kind === kind && a.currency === currency && a.opening_balance_cents === (kind === 'stock' ? 0 : opening))
          if (ex) { if (oldId) accountMap.set(oldId, ex.id); summary.accounts.skipped++; continue }
          const id = oldId && !accounts.some(a => a.id === oldId) ? oldId : newId()
          if (oldId) accountMap.set(oldId, id)
          accounts.push({ id, name, kind: kind as any, currency, opening_balance: (kind==='stock'?0:opening)/100, opening_balance_cents: kind==='stock'?0:opening, balance: 0, balance_cents: 0, balance_twd: 0, opening_balance_twd: 0, bank_name: String(r?.bank_name||''), last_four: String(r?.last_four||''), group: String(r?.group || r?.group_name || ''), hidden: !!r?.hidden, archived: !!r?.archived, exclude_from_net_worth: !!r?.exclude_from_net_worth, holdings: [], created_at: String(r?.created_at || new Date().toISOString()) })
          summary.accounts.created++
        }
        for (const r of categoriesIn as any[]) {
          const name = String(r?.name || '').trim(); const type = String(r?.type || '')
          if (!name || !['expense','income'].includes(type)) continue
          const oldId = r?.id != null ? String(r.id) : ''
          const ex = categories.find(c => c.type === type && c.name === name)
          if (ex) { if (oldId) categoryMap.set(oldId, ex.id); summary.categories.skipped++; continue }
          const id = oldId && !categories.some(c => c.id === oldId) ? oldId : newId()
          if (oldId) categoryMap.set(oldId, id)
          categories.push({ id, name, type: type as any, color: String(r?.color || '#80a992'), icon: r?.icon ?? null, archived: !!r?.archived, created_at: String(r?.created_at || new Date().toISOString()), is_default: false })
          summary.categories.created++
        }
        for (const r of transactionsIn as any[]) {
          const type = String(r?.type || '')
          if (!['expense','income','transfer'].includes(type)) continue
          const accountId = accountMap.get(String(r?.account_id ?? '')) || accounts.find(a => a.id === String(r?.account_id ?? ''))?.id
          if (!accountId) { summary.transactions.skipped++; continue }
          const toAccountId = accountMap.get(String(r?.to_account_id ?? '')) || accounts.find(a => a.id === String(r?.to_account_id ?? ''))?.id || null
          const categoryId = accountMap.get(String(r?.category_id ?? '')) || categories.find(c => c.id === String(r?.category_id ?? ''))?.id || null
          const amount = Math.round(Number(r?.amount_cents ?? (Number(r?.amount ?? 0) * 100)) || 0)
          const date = String(r?.date || '')
          if (amount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
          if (type === 'transfer' && (!toAccountId || toAccountId === accountId)) { summary.transactions.skipped++; continue }
          const note = String(r?.note || '').slice(0,200)
          const pmap: Record<string,string> = { '現金':'現金', 'Cash':'現金', '信用卡':'信用卡', 'Credit card':'信用卡', '銀行轉帳':'銀行轉帳', 'Bank transfer':'銀行轉帳', '電子支付':'電子支付', 'Digital payment':'電子支付' }
          const payment = (pmap[String(r?.payment || 'Cash')] || '現金') as any
          const dup = entries.find(e => e.type === type && e.amount_cents === amount && e.date === date && e.account_id === accountId && (e.to_account_id || null) === (type==='transfer'?toAccountId:null) && (e.category_id || null) === (type==='transfer'?null:(categoryId as string|null)) && e.note === note && e.payment === payment)
          if (dup) { summary.transactions.skipped++; continue }
          const account = accounts.find(a => a.id === accountId)
          entries.push({ id: newId(), type: type as any, amount: amount/100, amount_cents: amount, date, account_id: accountId, to_account_id: type==='transfer' ? toAccountId : null, category_id: type==='transfer' ? null : (categoryId as string|null), note, payment, currency: account?.currency || 'TWD', category: '', account_name: '', to_account_name: '', created_at: new Date().toISOString(), updated_at: new Date().toISOString() })
          summary.transactions.created++
        }
        for (const r of goalsIn as any[]) {
          const accountId = accountMap.get(String(r?.account_id ?? '')) || accounts.find(a => a.id === String(r?.account_id ?? ''))?.id
          if (!accountId || goals.some(g => g.account_id === accountId)) { summary.goals.skipped++; continue }
          const target = Math.round(Number(r?.target_amount_cents ?? (Number(r?.target_amount ?? 0) * 100)) || 0)
          if (target <= 0) { summary.goals.skipped++; continue }
          goals.push({ id: newId(), account_id: accountId, name: String(r?.name || 'Goal').slice(0,60), target_amount: target/100, target_amount_cents: target, target_date: r?.target_date || null, created_at: new Date().toISOString() })
          summary.goals.created++
        }
        for (const r of recurringIn as any[]) {
          const type = String(r?.type || ''); const accountId = accountMap.get(String(r?.account_id ?? '')) || accounts.find(a => a.id === String(r?.account_id ?? ''))?.id
          if (!['expense','income','transfer'].includes(type) || !accountId) { summary.recurring.skipped++; continue }
          const amount = Math.round(Number(r?.amount_cents ?? (Number(r?.amount ?? 0) * 100)) || 0)
          const start = String(r?.start_date || ''); if (amount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(start)) { summary.recurring.skipped++; continue }
          const toAccountId = accountMap.get(String(r?.to_account_id ?? '')) || accounts.find(a => a.id === String(r?.to_account_id ?? ''))?.id || null
          const categoryId = accountMap.get(String(r?.category_id ?? '')) || categories.find(c => c.id === String(r?.category_id ?? ''))?.id || null
          if (type === 'transfer' && (!toAccountId || toAccountId === accountId)) { summary.recurring.skipped++; continue }
          recurring.push({ id: newId(), name: String(r?.name || 'Recurring').slice(0,60), type: type as any, amount: amount/100, amount_cents: amount, account_id: accountId, to_account_id: type==='transfer'?toAccountId:null, category_id: type==='transfer'?null:(categoryId as string|null), payment: String(r?.payment || 'Bank transfer') as any, frequency: (['weekly','monthly','yearly'].includes(String(r?.frequency)) ? r.frequency : 'monthly'), start_date: start, next_due: /^\d{4}-\d{2}-\d{2}$/.test(String(r?.next_due||'')) ? String(r.next_due) : start, reminder_days: Number(r?.reminder_days ?? 3) || 0, active: !!r?.active, created_at: new Date().toISOString(), updated_at: new Date().toISOString() })
          summary.recurring.created++
        }
        return { ...d, accounts, categories, entries, goals, recurring }
      })
      return summary
    }
    const result = await api<{ summary: { accounts: { created: number; skipped: number }; categories: { created: number; skipped: number }; transactions: { created: number; skipped: number }; goals: { created: number; skipped: number }; recurring: { created: number; skipped: number } } }>('/import', { method: 'POST', body: JSON.stringify(payload) })
    reload()
    return result.summary
  }
  async function exportData(format: 'csv' | 'json') {
    const filename = format === 'csv' ? `ledger-${month}.csv` : 'daily-ledger-v1.json'
    if (!isDemo) return download(format === 'csv' ? `/export?month=${month}` : '/export/json', filename)
    if (format === 'json') {
      const data = { format: 'daily-ledger', schema_version: 1, exported_at: new Date().toISOString(), currency: 'TWD', amount_unit: 'minor', minor_unit_scale: 2, scope: 'all', goals: demo.goals.map(({ target_amount: _target, ...rest }) => rest), recurring: demo.recurring.map(({ amount: _amount, ...rest }) => rest), stock_trades: demo.stockTrades.map(({ settlement_amount: _settlement, name: _name, ...rest }) => rest), stock_actions: demo.stockActions.map(({ cash_amount: _cash, name: _name, ...rest }) => rest), accounts: accounts.map(({ balance: _balance, opening_balance: _opening, balance_twd: _balanceTwd, opening_balance_twd: _openingTwd, quote_missing: _quoteMissing, quote_stale: _quoteStale, quote_as_of: _quoteAsOf, is_default: _default, ...rest }) => rest), categories: categories.map(({ is_default: _default, ...rest }) => rest), transactions: demo.entries.map(({ amount: _amount, currency: _currency, category: _category, account_name: _account, to_account_name: _to, demo_note: _demo, ...rest }) => rest) }
      downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), filename)
    } else {
      const safe = (s: string) => `"${(/^[\s]*[=+\-@]/.test(s) ? "'" + s : s).replaceAll('"', '""')}"`
      const rows = demo.entries.filter(e => e.date.startsWith(month)).map(e => [e.date, t({ expense: '支出', income: '收入', transfer: '轉帳' }[e.type]), categoryLabel(categories.find(c => c.id === e.category_id), t('帳戶轉帳')), String(e.amount), e.currency, accountLabel(accounts.find(a => a.id === e.account_id)), accountLabel(accounts.find(a => a.id === e.to_account_id)), t(e.payment), e.demo_note ? t(e.note) : e.note].map(safe).join(','))
      const header = getLanguage() === 'en' ? 'Date,Type,Category,Amount,Currency,Account,Destination account,Payment method,Note\n' : '日期,類型,分類,金額,幣別,帳戶,轉入帳戶,付款方式,備註\n'
      downloadBlob(new Blob(['\ufeff', header, rows.join('\n')], { type: 'text/csv;charset=utf-8' }), filename)
    }
  }
  return { accounts, categories, goals, recurring, stockTrades, stockActions, records, summary, rates, loading, error, reload, saveEntry, deleteEntry, saveAccount, saveStockTrade, deleteStockTrade, saveStockAction, deleteStockAction, saveGoal, deleteGoal, saveRecurring, deleteRecurring, postRecurring, skipRecurring, saveCategory, deleteCategory, saveLineSettings, importData, exportData }
}

export type LedgerStore = ReturnType<typeof useLedgerData>
