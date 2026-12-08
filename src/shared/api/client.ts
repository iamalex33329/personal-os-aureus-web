import { getLanguage } from '../i18n/language'

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message) }
}

type Json = Record<string, any>

const API_ROOT = ((import.meta.env.VITE_API_BASE as string | undefined) || '/api').replace(/\/+$/, '')
const AUREUS = `${API_ROOT}/personal-os-aureus`
const AUTH = `${API_ROOT}/auth`
const ACCESS_KEY = 'aureus.access_token'
const REFRESH_KEY = 'aureus.refresh_token'

const paymentsToApi: Record<string, string> = {
  '現金': 'Cash',
  '信用卡': 'Credit card',
  '銀行轉帳': 'Bank transfer',
  '電子支付': 'Digital payment',
}
const paymentsFromApi: Record<string, string> = {
  'Cash': '現金',
  'Credit card': '信用卡',
  'Bank transfer': '銀行轉帳',
  'Digital payment': '電子支付',
}

const asId = (value: any) => (value === null || value === undefined || value === '' ? '' : String(value))
const optId = (value: any) => (value === null || value === undefined || value === '' ? null : String(value))
const num = (value: any) => (value === null || value === undefined || value === '' ? 0 : Number(value))
const paymentToApi = (value: any) => paymentsToApi[String(value ?? '')] || String(value || 'Cash')
const paymentFromApi = (value: any) => paymentsFromApi[String(value ?? '')] || String(value ?? '')

function parseBody(body: BodyInit | null | undefined): Json {
  if (typeof body !== 'string' || body.trim() === '') return {}
  try {
    const parsed = JSON.parse(body)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function saveSession(token?: string, refresh?: string) {
  if (token) localStorage.setItem(ACCESS_KEY, token)
  if (refresh) localStorage.setItem(REFRESH_KEY, refresh)
}

export function clearSession() {
  localStorage.removeItem(ACCESS_KEY)
  localStorage.removeItem(REFRESH_KEY)
}

export function hasSession() {
  return !!localStorage.getItem(ACCESS_KEY)
}

async function refreshSession(): Promise<boolean> {
  const refreshToken = localStorage.getItem(REFRESH_KEY)
  if (!refreshToken) return false
  try {
    const response = await fetch(`${AUTH}/refresh.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
    })
    const payload = await response.json().catch(() => null)
    if (!response.ok || !payload || payload.ok === false) {
      clearSession()
      return false
    }
    const data = payload.data || {}
    saveSession(data.token, data.refresh_token)
    return !!data.token
  } catch {
    return false
  }
}

async function request(path: string, method: string, body?: Json, signal?: AbortSignal, allowRefresh = true): Promise<Response> {
  const headers: Record<string, string> = { 'X-Requested-With': 'ledger', 'Accept-Language': getLanguage() }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = localStorage.getItem(ACCESS_KEY)
  if (token) headers['Authorization'] = `Bearer ${token}`
  const fullPath = path.startsWith('http') || path.startsWith(`${API_ROOT}/`) || path === API_ROOT ? path : `${API_ROOT}${path}`
  let response: Response
  try {
    response = await fetch(fullPath, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    })
  } catch {
    throw new ApiError('連線失敗，請確認網路與後端服務後重試。', 0)
  }
  if (response.status === 401 && allowRefresh && (await refreshSession())) {
    return request(path, method, body, signal, false)
  }
  return response
}

async function unwrap(response: Response): Promise<any> {
  const payload = await response.json().catch(() => null)
  if (!response.ok || (payload && payload.ok === false)) {
    const fallback = response.status ? `操作失敗（HTTP ${response.status}），請稍後再試。` : '操作失敗，請稍後再試。'
    const message = payload?.message || payload?.detail || fallback
    if (import.meta.env.DEV) console.error('[api]', response.url, response.status, payload)
    throw new ApiError(String(message), response.status)
  }
  if (payload && typeof payload === 'object' && 'data' in payload) return payload.data
  return payload
}

async function send(path: string, method: 'GET' | 'POST', body?: Json, signal?: AbortSignal, allowRefresh = true): Promise<any> {
  const response = await request(path, method, body, signal, allowRefresh)
  return unwrap(response)
}

function mapUser(raw: Json = {}): Json {
  return {
    id: asId(raw.id),
    name: String(raw.name ?? raw.username ?? ''),
    email: String(raw.email ?? ''),
  }
}

function mapHolding(raw: Json = {}): Json {
  const costCents = num(raw.cost_cents)
  const marketCents = num(raw.market_value_cents)
  return {
    symbol: String(raw.symbol ?? ''),
    name: String(raw.name ?? raw.symbol ?? ''),
    shares: num(raw.shares),
    cost_cents: costCents,
    cost: raw.cost !== undefined ? num(raw.cost) : costCents / 100,
    average_cost_cents: num(raw.average_cost_cents),
    average_cost: raw.average_cost !== undefined ? num(raw.average_cost) : num(raw.average_cost_cents) / 100,
    realized_pnl_cents: num(raw.realized_pnl_cents),
    realized_pnl: raw.realized_pnl !== undefined ? num(raw.realized_pnl) : num(raw.realized_pnl_cents) / 100,
    dividend_income_cents: num(raw.dividend_income_cents),
    dividend_income: raw.dividend_income !== undefined ? num(raw.dividend_income) : num(raw.dividend_income_cents) / 100,
    available: !!raw.available,
    price_cents: raw.price_cents === null || raw.price_cents === undefined ? null : num(raw.price_cents),
    price: raw.price === null || raw.price === undefined ? null : num(raw.price),
    currency: raw.currency ?? null,
    as_of: raw.as_of ?? null,
    provider: raw.provider ?? null,
    stale: !!raw.stale,
    market_value_cents: marketCents,
    market_value: raw.market_value !== undefined ? num(raw.market_value) : marketCents / 100,
    unrealized_pnl_cents: raw.unrealized_pnl_cents === null || raw.unrealized_pnl_cents === undefined ? null : num(raw.unrealized_pnl_cents),
    unrealized_pnl: raw.unrealized_pnl === null || raw.unrealized_pnl === undefined ? null : num(raw.unrealized_pnl),
    return_percent: raw.return_percent === null || raw.return_percent === undefined ? null : num(raw.return_percent),
  }
}

function mapAccount(raw: Json = {}): Json {
  const openingCents = num(raw.opening_balance_cents)
  const opening = raw.opening_balance !== undefined ? num(raw.opening_balance) : openingCents / 100
  const balanceCents = num(raw.balance_cents)
  const balance = raw.balance !== undefined ? num(raw.balance) : balanceCents / 100
  return {
    id: asId(raw.id),
    name: String(raw.name ?? ''),
    kind: String(raw.kind ?? 'cash'),
    bank_name: String(raw.bank_name ?? ''),
    last_four: String(raw.last_four ?? ''),
    opening_balance: opening,
    opening_balance_cents: openingCents,
    balance,
    balance_cents: balanceCents,
    currency: String(raw.currency ?? 'TWD'),
    balance_twd: raw.balance_twd !== undefined ? num(raw.balance_twd) : balance,
    opening_balance_twd: raw.opening_balance_twd !== undefined ? num(raw.opening_balance_twd) : opening,
    holdings: Array.isArray(raw.holdings) ? raw.holdings.map(mapHolding) : [],
    realized_pnl_cents: raw.realized_pnl_cents !== undefined ? num(raw.realized_pnl_cents) : undefined,
    realized_pnl: raw.realized_pnl !== undefined ? num(raw.realized_pnl) : undefined,
    dividend_income_cents: raw.dividend_income_cents !== undefined ? num(raw.dividend_income_cents) : undefined,
    dividend_income: raw.dividend_income !== undefined ? num(raw.dividend_income) : undefined,
    quote_missing: !!raw.quote_missing,
    quote_stale: !!raw.quote_stale,
    quote_as_of: raw.quote_as_of ?? null,
    group: String(raw.group ?? ''),
    hidden: !!raw.hidden,
    archived: !!raw.archived,
    exclude_from_net_worth: !!raw.exclude_from_net_worth,
    created_at: String(raw.created_at ?? ''),
    is_default: false,
  }
}

function mapCategory(raw: Json = {}): Json {
  return {
    id: asId(raw.id),
    name: String(raw.name ?? ''),
    type: String(raw.type ?? 'expense'),
    color: String(raw.color ?? '#80a992'),
    icon: raw.icon ?? null,
    archived: !!raw.archived,
    created_at: String(raw.created_at ?? ''),
    is_default: !!raw.is_default,
  }
}

function mapEntry(raw: Json = {}): Json {
  return {
    id: asId(raw.id),
    type: String(raw.type ?? 'expense'),
    amount: num(raw.amount),
    amount_cents: num(raw.amount_cents),
    category_id: optId(raw.category_id),
    account_id: asId(raw.account_id),
    to_account_id: optId(raw.to_account_id),
    date: String(raw.date ?? ''),
    note: String(raw.note ?? ''),
    payment: paymentFromApi(raw.payment),
    currency: String(raw.currency ?? 'TWD'),
    category: String(raw.category_name ?? raw.category ?? ''),
    account_name: String(raw.account_name ?? ''),
    to_account_name: String(raw.to_account_name ?? ''),
    created_at: String(raw.created_at ?? ''),
    updated_at: String(raw.updated_at ?? ''),
  }
}

function mapGoal(raw: Json = {}): Json {
  return {
    id: asId(raw.id),
    name: String(raw.name ?? ''),
    account_id: asId(raw.account_id),
    target_amount: num(raw.target_amount),
    target_amount_cents: num(raw.target_amount_cents),
    target_date: raw.target_date ?? null,
    created_at: String(raw.created_at ?? ''),
  }
}

function mapRecurring(raw: Json = {}): Json {
  return {
    id: asId(raw.id),
    name: String(raw.name ?? ''),
    type: String(raw.type ?? 'expense'),
    amount: num(raw.amount),
    amount_cents: num(raw.amount_cents),
    account_id: asId(raw.account_id),
    to_account_id: optId(raw.to_account_id),
    category_id: optId(raw.category_id),
    payment: paymentFromApi(raw.payment),
    frequency: String(raw.frequency ?? 'monthly'),
    start_date: String(raw.start_date ?? ''),
    next_due: String(raw.next_due ?? ''),
    reminder_days: num(raw.reminder_days),
    active: !!raw.active,
    created_at: String(raw.created_at ?? ''),
    updated_at: String(raw.updated_at ?? ''),
  }
}

function mapStockTrade(raw: Json = {}): Json {
  return {
    id: asId(raw.id),
    account_id: asId(raw.account_id),
    symbol: String(raw.symbol ?? ''),
    name: String(raw.name ?? raw.symbol ?? ''),
    side: String(raw.side ?? 'buy'),
    shares: num(raw.shares),
    settlement_amount: raw.settlement_amount !== undefined ? num(raw.settlement_amount) : num(raw.settlement_cents) / 100,
    settlement_cents: raw.settlement_cents !== undefined ? num(raw.settlement_cents) : Math.round(num(raw.settlement_amount) * 100),
    trade_date: String(raw.trade_date ?? ''),
    note: String(raw.note ?? ''),
    created_at: String(raw.created_at ?? ''),
    updated_at: String(raw.updated_at ?? ''),
  }
}

function mapStockAction(raw: Json = {}): Json {
  const out: Json = {
    id: asId(raw.id),
    account_id: asId(raw.account_id),
    symbol: String(raw.symbol ?? ''),
    name: String(raw.name ?? raw.symbol ?? ''),
    kind: String(raw.kind ?? 'opening'),
    action_date: String(raw.action_date ?? ''),
    note: String(raw.note ?? ''),
    created_at: String(raw.created_at ?? ''),
    updated_at: String(raw.updated_at ?? ''),
  }
  if (raw.shares !== undefined && raw.shares !== null) out.shares = num(raw.shares)
  if (raw.cash_amount !== undefined && raw.cash_amount !== null) out.cash_amount = num(raw.cash_amount)
  if (raw.cash_cents !== undefined && raw.cash_cents !== null) out.cash_cents = num(raw.cash_cents)
  if (raw.average_cost !== undefined && raw.average_cost !== null) out.average_cost = num(raw.average_cost)
  if (raw.cost_cents !== undefined && raw.cost_cents !== null) out.cost_cents = num(raw.cost_cents)
  if (raw.split_from !== undefined && raw.split_from !== null) out.split_from = num(raw.split_from)
  if (raw.split_to !== undefined && raw.split_to !== null) out.split_to = num(raw.split_to)
  return out
}

function accountBody(body: Json): Json {
  const out = { ...body }
  if (out.opening_balance_cents === undefined) out.opening_balance_cents = Math.round(num(out.opening_balance) * 100)
  return out
}

function entryBody(body: Json): Json {
  const out = { ...body }
  if (out.amount_cents === undefined) out.amount_cents = Math.round(num(out.amount) * 100)
  out.payment = paymentToApi(out.payment)
  return out
}

function goalBody(body: Json): Json {
  const out = { ...body }
  if (out.target_amount_cents === undefined) out.target_amount_cents = Math.round(num(out.target_amount) * 100)
  return out
}

function recurringBody(body: Json): Json {
  const out = { ...body }
  if (out.amount_cents === undefined) out.amount_cents = Math.round(num(out.amount) * 100)
  out.payment = paymentToApi(out.payment)
  return out
}

function stockTradeBody(body: Json): Json {
  const out = { ...body }
  if (out.settlement_cents === undefined) out.settlement_cents = Math.round(num(out.settlement_amount) * 100)
  return out
}

function stockActionBody(body: Json): Json {
  const out = { ...body }
  if (out.cash_amount !== undefined && out.cash_cents === undefined) out.cash_cents = Math.round(num(out.cash_amount) * 100)
  return out
}

function itemsPath(path: string, params: URLSearchParams) {
  const query = params.toString()
  return query ? `${path}?${query}` : path
}

async function authApi(action: string | undefined, body: Json, signal?: AbortSignal): Promise<any> {
  if (action === 'me') {
    const data = await send(`${AUTH}/get_user_profile.php`, 'GET', undefined, signal)
    return mapUser(data.user)
  }
  if (action === 'login') {
    const data = await send(`${AUTH}/login.php`, 'POST', {
      username: String(body.username || body.email || body.identifier || ''),
      email: String(body.email || ''),
      password: String(body.password || ''),
    }, signal, false)
    saveSession(data.token, data.refresh_token)
    return mapUser(data.user)
  }
  if (action === 'register') {
    const data = await send(`${AUTH}/register.php`, 'POST', {
      username: deriveUsername(body),
      email: String(body.email || ''),
      password: String(body.password || ''),
    }, signal, false)
    saveSession(data.token, data.refresh_token)
    return mapUser(data.user)
  }
  if (action === 'logout') {
    try {
      await send(`${AUTH}/logout.php`, 'POST', { refresh_token: localStorage.getItem(REFRESH_KEY) || '' }, signal, false)
    } finally {
      clearSession()
    }
    return undefined
  }
  if (action === 'password') {
    await send(`${AUTH}/change_password.php`, 'POST', {
      old_password: String(body.current_password || ''),
      new_password: String(body.new_password || ''),
    }, signal, false)
    return undefined
  }
  if (action === 'forgot') {
    return await send(`${AUTH}/forgot_password.php`, 'POST', {
      email: String(body.email || ''),
    }, signal, false)
  }
  if (action === 'reset') {
    await send(`${AUTH}/reset_password.php`, 'POST', {
      reset_token: String(body.reset_token || ''),
      new_password: String(body.new_password || ''),
    }, signal, false)
    return undefined
  }
  if (action === 'line') return {}
  if (action === 'account') throw new ApiError('刪除帳號功能尚未支援，請聯絡管理員。', 501)
  throw new ApiError('不支援的登入操作。', 404)
}

function deriveUsername(body: Json): string {
  const name = String(body.name || '').trim()
  if (/^[A-Za-z0-9_.-]{3,50}$/.test(name)) return name
  const email = String(body.email || '').trim().toLowerCase()
  const local = (email.split('@')[0] || '').replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 40)
  if (local.length >= 3) return local
  return `user${Math.random().toString(36).slice(2, 8)}`
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase()
  const url = new URL(path, 'http://local.invalid')
  const segments = url.pathname.split('/').filter(Boolean)
  const [resource, first, second] = segments
  const signal = options.signal ?? undefined
  const body = parseBody(options.body)

  if (resource === 'auth') return (await authApi(first, body, signal)) as T

  if (resource === 'accounts') {
    if (!first && method === 'GET') {
      const data = await send(`${AUREUS}/accounts.php`, 'GET', undefined, signal)
      return (data.items || []).map(mapAccount) as T
    }
    if (!first) {
      const data = await send(`${AUREUS}/account_create.php`, 'POST', accountBody(body), signal)
      return mapAccount(data.account) as T
    }
    if (method === 'PUT') {
      const data = await send(`${AUREUS}/account_update.php`, 'POST', { ...accountBody(body), id: first }, signal)
      return mapAccount(data.account) as T
    }
    throw new ApiError('不支援的帳戶操作。', 405)
  }

  if (resource === 'categories') {
    if (!first && method === 'GET') {
      const data = await send(`${AUREUS}/categories.php`, 'GET', undefined, signal)
      return (data.items || []).map(mapCategory) as T
    }
    if (!first) {
      const data = await send(`${AUREUS}/category_create.php`, 'POST', body, signal)
      return mapCategory(data.category) as T
    }
    if (method === 'PUT') {
      const data = await send(`${AUREUS}/category_update.php`, 'POST', { ...body, id: first }, signal)
      return mapCategory(data.category) as T
    }
    if (method === 'DELETE') {
      await send(`${AUREUS}/category_delete.php`, 'POST', { id: first }, signal)
      return undefined as T
    }
    throw new ApiError('不支援的分類操作。', 405)
  }

  if (resource === 'goals') {
    if (!first && method === 'GET') {
      const data = await send(`${AUREUS}/goals.php`, 'GET', undefined, signal)
      return (data.items || []).map(mapGoal) as T
    }
    if (!first) {
      const data = await send(`${AUREUS}/goal_create.php`, 'POST', goalBody(body), signal)
      return mapGoal(data.goal) as T
    }
    if (method === 'PUT') {
      const data = await send(`${AUREUS}/goal_update.php`, 'POST', { ...goalBody(body), id: first }, signal)
      return mapGoal(data.goal) as T
    }
    if (method === 'DELETE') {
      await send(`${AUREUS}/goal_delete.php`, 'POST', { id: first }, signal)
      return undefined as T
    }
    throw new ApiError('不支援的目標操作。', 405)
  }

  if (resource === 'recurring') {
    if (!first && method === 'GET') {
      const data = await send(`${AUREUS}/recurring.php`, 'GET', undefined, signal)
      return (data.items || []).map(mapRecurring) as T
    }
    if (!first) {
      const data = await send(`${AUREUS}/recurring_create.php`, 'POST', recurringBody(body), signal)
      return mapRecurring(data.rule) as T
    }
    if (second === 'post') {
      const data = await send(`${AUREUS}/recurring_post.php`, 'POST', { id: first, due_date: body.due_date }, signal)
      return { rule: mapRecurring(data.rule), transaction: mapEntry(data.transaction) } as T
    }
    if (second === 'skip') {
      const data = await send(`${AUREUS}/recurring_skip.php`, 'POST', { id: first, due_date: body.due_date }, signal)
      return mapRecurring(data.rule) as T
    }
    if (method === 'PUT') {
      const data = await send(`${AUREUS}/recurring_update.php`, 'POST', { ...recurringBody(body), id: first }, signal)
      return mapRecurring(data.rule) as T
    }
    if (method === 'DELETE') {
      await send(`${AUREUS}/recurring_delete.php`, 'POST', { id: first }, signal)
      return undefined as T
    }
    throw new ApiError('不支援的定期交易操作。', 405)
  }

  if (resource === 'transactions') {
    if (!first && method === 'GET') {
      const params = new URLSearchParams()
      params.set('month', url.searchParams.get('month') || '')
      const kind = url.searchParams.get('kind')
      if (kind) params.set('type', kind)
      const category = url.searchParams.get('category')
      if (category) params.set('category_id', category)
      const accountId = url.searchParams.get('account_id')
      if (accountId) params.set('account_id', accountId)
      const q = url.searchParams.get('q')
      if (q) params.set('q', q)
      params.set('page', url.searchParams.get('page') || '1')
      const pageSize = url.searchParams.get('page_size')
      if (pageSize) params.set('page_size', pageSize)
      const data = await send(itemsPath(`${AUREUS}/transactions.php`, params), 'GET', undefined, signal)
      return {
        items: (data.items || []).map(mapEntry),
        total: num(data.total),
        page: num(data.page),
        page_size: num(data.page_size),
      } as T
    }
    if (!first) {
      const data = await send(`${AUREUS}/transaction_create.php`, 'POST', entryBody(body), signal)
      return mapEntry(data.transaction) as T
    }
    if (method === 'PUT') {
      const data = await send(`${AUREUS}/transaction_update.php`, 'POST', { ...entryBody(body), id: first }, signal)
      return mapEntry(data.transaction) as T
    }
    if (method === 'DELETE') {
      await send(`${AUREUS}/transaction_delete.php`, 'POST', { id: first }, signal)
      return undefined as T
    }
    throw new ApiError('不支援的收支操作。', 405)
  }

  if (resource === 'import' && method === 'POST') {
    const data = await send(`${AUREUS}/import_json.php`, 'POST', body, signal)
    return data as T
  }

  if (resource === 'dashboard' && method === 'GET') {
    const params = new URLSearchParams({ month: url.searchParams.get('month') || '' })
    const data = await send(itemsPath(`${AUREUS}/dashboard.php`, params), 'GET', undefined, signal)
    return {
      income: num(data.income),
      expense: num(data.expense),
      balance: num(data.balance),
      count: num(data.count),
      transfer_count: num(data.transfer_count),
      categories: (data.categories || []).map((row: Json) => ({
        category: String(row.category ?? ''),
        amount: num(row.amount),
      })),
      daily: (data.daily || []).map((row: Json) => ({
        date: String(row.date ?? ''),
        type: String(row.type ?? 'expense'),
        amount: num(row.amount),
      })),
    } as T
  }

  if (resource === 'rates') throw new ApiError('匯率服務尚未支援。', 501)

  if (resource === 'stock-trades') {
    if (!first && method === 'GET') {
      const data = await send(`${AUREUS}/stock_trades.php`, 'GET', undefined, signal)
      return (data.items || []).map(mapStockTrade) as T
    }
    if (!first) {
      const data = await send(`${AUREUS}/stock_trade_create.php`, 'POST', stockTradeBody(body), signal)
      return mapStockTrade(data.trade) as T
    }
    if (method === 'PUT') {
      const data = await send(`${AUREUS}/stock_trade_update.php`, 'POST', { ...stockTradeBody(body), id: first }, signal)
      return mapStockTrade(data.trade) as T
    }
    if (method === 'DELETE') {
      await send(`${AUREUS}/stock_trade_delete.php`, 'POST', { id: first }, signal)
      return undefined as T
    }
    throw new ApiError('不支援的股票買賣操作。', 405)
  }

  if (resource === 'stock-actions') {
    if (!first && method === 'GET') {
      const data = await send(`${AUREUS}/stock_actions.php`, 'GET', undefined, signal)
      return (data.items || []).map(mapStockAction) as T
    }
    if (!first) {
      const data = await send(`${AUREUS}/stock_action_create.php`, 'POST', stockActionBody(body), signal)
      return mapStockAction(data.action) as T
    }
    if (method === 'PUT') {
      const data = await send(`${AUREUS}/stock_action_update.php`, 'POST', { ...stockActionBody(body), id: first }, signal)
      return mapStockAction(data.action) as T
    }
    if (method === 'DELETE') {
      await send(`${AUREUS}/stock_action_delete.php`, 'POST', { id: first }, signal)
      return undefined as T
    }
    throw new ApiError('不支援的持股異動操作。', 405)
  }

  throw new ApiError('不支援的 API 路徑。', 404)
}

export async function download(path: string, filename: string) {
  const url = new URL(path, 'http://local.invalid')
  const month = url.searchParams.get('month') || ''
  const phpPath = url.pathname === '/export/json'
    ? `${AUREUS}/export_json.php`
    : itemsPath(`${AUREUS}/export_csv.php`, new URLSearchParams(month ? { month } : {}))
  const response = await request(phpPath, 'GET')
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.message || data.detail || '下載失敗，請稍後再試。')
  }
  downloadBlob(await response.blob(), filename)
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url; link.download = filename; link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
