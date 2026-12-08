import { currentMonth, localDate } from '../../shared/lib/format'
import { defaultCategoryIcon, defaultExpenseColors, defaultIncomeColors } from '../../shared/ui/CategoryIcon'
import type { Account, Category, Entry, Goal, Kind, RecurringRule, StockAction, StockHolding, StockTrade, Summary } from '../../shared/types/models'

export function demoData() {
  const created_at = new Date().toISOString()
  const accounts: Account[] = [
    { id: 'a'.repeat(24), name: '隨身現金', kind: 'cash', bank_name: '', last_four: '', opening_balance: 2000, opening_balance_cents: 200000, balance: 2000, balance_cents: 200000, balance_twd: 2000, opening_balance_twd: 2000, currency: 'TWD', holdings: [], group: '日常', hidden: false, archived: false, exclude_from_net_worth: false, created_at, is_default: true },
    { id: 'b'.repeat(24), name: '生活主帳戶', kind: 'bank', bank_name: '台新銀行', last_four: '1234', opening_balance: 30000, opening_balance_cents: 3000000, balance: 30000, balance_cents: 3000000, balance_twd: 30000, opening_balance_twd: 30000, currency: 'TWD', holdings: [], group: '日常', hidden: false, archived: false, exclude_from_net_worth: false, created_at, is_default: true },
    { id: 'c'.repeat(24), name: '存股帳戶', kind: 'stock', bank_name: '', last_four: '', opening_balance: 0, opening_balance_cents: 0, balance: 137800, balance_cents: 13780000, balance_twd: 137800, opening_balance_twd: 0, currency: 'TWD', holdings: [], realized_pnl: 0, realized_pnl_cents: 0, dividend_income: 1500, dividend_income_cents: 150000, quote_missing: false, quote_stale: false, quote_as_of: localDate(), group: '投資', hidden: false, archived: false, exclude_from_net_worth: false, created_at, is_default: true },
  ]
  const categories: Category[] = [...Object.entries(defaultExpenseColors).map(([name, color]) => ({ name, type: 'expense' as const, color })), ...Object.entries(defaultIncomeColors).map(([name, color]) => ({ name, type: 'income' as const, color }))].map((c, i) => ({ ...c, icon: defaultCategoryIcon(c.name), id: (i + 1).toString(16).padStart(24, '0'), archived: false, created_at, is_default: true }))
  const samples: [Kind, number, string, number, string, string][] = [
    ['income', 58000, '薪資', 5, '每個月努力的成果', '銀行轉帳'], ['income', 4500, '兼職', 12, '設計接案', '銀行轉帳'],
    ['expense', 180, '餐飲', 2, '巷口的早午餐', '電子支付'], ['expense', 1280, '餐飲', 8, '和朋友一起吃晚餐', '信用卡'],
    ['expense', 1200, '交通', 3, '通勤月票', '電子支付'], ['expense', 1680, '購物', 10, '喜歡了很久的襯衫', '信用卡'],
    ['expense', 12000, '居家', 5, '這個月的房租', '銀行轉帳'], ['expense', 790, '娛樂', 15, '週末電影與爆米花', '信用卡'],
    ['expense', 450, '餐飲', 18, '週末咖啡時光', '現金'], ['expense', 890, '學習', 20, '書店買了兩本書', '信用卡'],
    ['expense', 350, '健康', 22, '運動，照顧自己', '現金'], ['expense', 220, '餐飲', 25, '一個人的晚餐', '電子支付'],
  ]
  const goals: Goal[] = [
    { id: 'd'.repeat(24), name: '旅行基金', account_id: accounts[1].id, target_amount: 50000, target_amount_cents: 5000000, target_date: `${Number(currentMonth().slice(0, 4)) + 1}-03-31`, created_at },
    { id: 'f'.repeat(24), name: '存股基金', account_id: accounts[2].id, target_amount: 200000, target_amount_cents: 20000000, target_date: `${Number(currentMonth().slice(0, 4)) + 2}-12-31`, created_at },
  ]
  const stockTrades: StockTrade[] = [
    { id: '1'.repeat(24), account_id: accounts[2].id, symbol: '2330.TW', name: '台積電', side: 'buy', shares: 120, settlement_amount: 90000, settlement_cents: 9000000, trade_date: `${currentMonth()}-03`, note: '定期定額', created_at, updated_at: created_at },
    { id: '3'.repeat(24), account_id: accounts[2].id, symbol: '2330.TW', name: '台積電', side: 'sell', shares: 20, settlement_amount: 20000, settlement_cents: 2000000, trade_date: `${currentMonth()}-18`, note: '調整持股', created_at, updated_at: created_at },
  ]
  const stockActions: StockAction[] = [
    { id: '6'.repeat(24), account_id: accounts[2].id, symbol: '0050.TW', name: '元大台灣50', kind: 'opening', action_date: `${currentMonth()}-04`, shares: 200, average_cost: 150, cost_cents: 3000000, note: '期初持股', created_at, updated_at: created_at },
    { id: '4'.repeat(24), account_id: accounts[2].id, symbol: '2330.TW', name: '台積電', kind: 'cash_dividend', action_date: `${currentMonth()}-06`, cash_amount: 1500, cash_cents: 150000, note: '現金股利', created_at, updated_at: created_at },
    { id: '5'.repeat(24), account_id: accounts[2].id, symbol: '0050.TW', name: '元大台灣50', kind: 'stock_dividend', action_date: `${currentMonth()}-07`, shares: 10, note: '股票股利', created_at, updated_at: created_at },
  ]
  const recurring: RecurringRule[] = [{ id: 'e'.repeat(24), name: '房租', type: 'expense', amount: 12000, amount_cents: 1200000, account_id: accounts[1].id, to_account_id: null, category_id: categories.find(c => c.name === '居家')!.id, payment: '銀行轉帳', frequency: 'monthly', start_date: localDate(), next_due: localDate(), reminder_days: 3, active: true, created_at, updated_at: created_at }]
  const entries: Entry[] = samples.map(([type, amount, category, day, note, payment], i) => ({ id: (i + 101).toString(16).padStart(24, '0'), type, amount, amount_cents: amount * 100, currency: 'TWD', category, category_id: categories.find(c => c.name === category)!.id, date: `${currentMonth()}-${String(day).padStart(2, '0')}`, note, payment, account_id: accounts[payment === '現金' ? 0 : 1].id, account_name: accounts[payment === '現金' ? 0 : 1].name, to_account_id: null, to_account_name: '', created_at, updated_at: created_at, demo_note: true }))
  return { accounts, categories, entries, goals, recurring, stockTrades, stockActions }
}

export function summarize(rows: Entry[]): Summary {
  const income = rows.filter(r => r.type === 'income').reduce((s, r) => s + r.amount_cents, 0)
  const expense = rows.filter(r => r.type === 'expense').reduce((s, r) => s + r.amount_cents, 0)
  const grouped = new Map<string, number>()
  rows.filter(r => r.type === 'expense').forEach(r => grouped.set(r.category, (grouped.get(r.category) || 0) + r.amount_cents))
  return { income: income / 100, expense: expense / 100, balance: (income - expense) / 100, count: rows.filter(r => r.type !== 'transfer').length, transfer_count: rows.filter(r => r.type === 'transfer').length, categories: [...grouped].map(([category, amount]) => ({ category, amount: amount / 100 })).sort((a, b) => b.amount - a.amount), daily: rows.filter(r => r.type !== 'transfer').map(r => ({ date: r.date, type: r.type, amount: r.amount })) }
}

export const demoQuotes: Record<string, { name: string; price_cents: number }> = {
  '2330.TW': { name: '台積電', price_cents: 100000 },
  '0050.TW': { name: '元大台灣50', price_cents: 18000 },
}

type DemoPosition = { shares: number; cost: number; realized: number; dividends: number }

type DemoStockEvent = { date: string; order: number; created_at: string; id: string; trade?: StockTrade; action?: StockAction }

function orderedStockEvents(trades: StockTrade[], actions: StockAction[]) {
  const events: DemoStockEvent[] = [
    ...trades.map(trade => ({ date: trade.trade_date, order: 1, created_at: trade.created_at, id: trade.id, trade })),
    ...actions.map(action => ({ date: action.action_date, order: 0, created_at: action.created_at, id: action.id, action })),
  ]
  return events.sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
}

export function stockPositions(trades: StockTrade[], actions: StockAction[] = []) {
  const positions = new Map<string, DemoPosition>()
  for (const event of orderedStockEvents(trades, actions)) {
    const row = event.trade || event.action!
    const key = `${row.account_id}|${row.symbol}`
    const position = positions.get(key) || { shares: 0, cost: 0, realized: 0, dividends: 0 }
    if (event.action) {
      if (event.action.kind === 'opening') {
        if (position.shares > 0) throw new Error('期初持股前必須先清除或賣出既有持股。')
        position.shares += event.action.shares || 0
        position.cost += event.action.cost_cents || 0
        positions.set(key, position)
        continue
      }
      if (position.shares <= 0) throw new Error('股利或分割發生時必須持有股票。')
      if (event.action.kind === 'cash_dividend') position.dividends += event.action.cash_cents || 0
      else if (event.action.kind === 'stock_dividend') position.shares += event.action.shares || 0
      else {
        const from = event.action.split_from || 1
        const to = event.action.split_to || 1
        if ((position.shares * to) % from) throw new Error('分割後股數不是整數，請確認分割比例。')
        position.shares = position.shares * to / from
      }
    } else if (event.trade!.side === 'buy') {
      position.shares += event.trade!.shares
      position.cost += event.trade!.settlement_cents
    } else {
      if (event.trade!.shares > position.shares) throw new Error('賣出股數超過當時持有股數。')
      const removed = position.shares ? Math.round(position.cost * event.trade!.shares / position.shares) : 0
      position.cost -= removed
      position.shares -= event.trade!.shares
      position.realized += event.trade!.settlement_cents - removed
    }
    positions.set(key, position)
  }
  return positions
}

function stockHoldings(account: Account, positions: Map<string, DemoPosition>): StockHolding[] {
  return [...positions].filter(([key, position]) => key.startsWith(`${account.id}|`) && position.shares > 0).map(([key, position]) => {
    const symbol = key.slice(account.id.length + 1)
    const quote = demoQuotes[symbol]
    const price = quote?.price_cents ?? null
    const market = price === null ? 0 : price * position.shares
    const unrealized = price === null ? null : market - position.cost
    return { symbol, name: quote?.name || symbol, shares: position.shares, cost_cents: position.cost, cost: position.cost / 100, average_cost_cents: Math.round(position.cost / position.shares), average_cost: Math.round(position.cost / position.shares) / 100, realized_pnl_cents: position.realized, realized_pnl: position.realized / 100, dividend_income_cents: position.dividends, dividend_income: position.dividends / 100, available: price !== null, price_cents: price, price: price === null ? null : price / 100, currency: price === null ? null : 'TWD', as_of: price === null ? null : localDate(), provider: price === null ? null : '示範資料', stale: false, market_value_cents: market, market_value: market / 100, unrealized_pnl_cents: unrealized, unrealized_pnl: unrealized === null ? null : unrealized / 100, return_percent: unrealized === null || !position.cost ? null : Math.round(unrealized / position.cost * 10000) / 100 }
  })
}

export function balances(accounts: Account[], entries: Entry[], trades: StockTrade[] = [], actions: StockAction[] = []): Account[] {
  const positions = stockPositions(trades, actions)
  return accounts.map(account => {
    if (account.kind === 'stock') {
      const holdings = stockHoldings(account, positions)
      const cents = holdings.reduce((sum, holding) => sum + holding.market_value_cents, 0)
      const accountPositions = [...positions].filter(([key]) => key.startsWith(`${account.id}|`)).map(([, position]) => position)
      const realized = accountPositions.reduce((sum, position) => sum + position.realized, 0)
      const dividends = accountPositions.reduce((sum, position) => sum + position.dividends, 0)
      return { ...account, holdings, balance_cents: cents, balance: cents / 100, balance_twd: cents / 100, realized_pnl_cents: realized, realized_pnl: realized / 100, dividend_income_cents: dividends, dividend_income: dividends / 100, quote_missing: holdings.some(holding => !holding.available), quote_stale: false, quote_as_of: holdings.find(holding => holding.as_of)?.as_of || null }
    }
    let cents = account.opening_balance_cents
    for (const e of entries) {
      if (e.account_id === account.id) cents += e.type === 'income' ? e.amount_cents : -e.amount_cents
      if (e.type === 'transfer' && e.to_account_id === account.id) cents += e.amount_cents
    }
    return { ...account, balance_cents: cents, balance: cents / 100, balance_twd: cents / 100, opening_balance_twd: account.opening_balance_cents / 100 }
  })
}
