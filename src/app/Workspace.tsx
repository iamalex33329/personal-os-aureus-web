import { useEffect, useRef, useState } from 'react'
import { ArrowRight, BarChart3, BookOpen, CalendarClock, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, LayoutDashboard, Leaf, Loader2, LogOut, MoreHorizontal, Plus, Settings, Sparkles, Tags, Target, Trash2, TrendingUp, Wallet } from 'lucide-react'
import { useLedgerData } from './useLedgerData'
import { AccountsPage } from '../features/accounts/AccountsPage'
import { CategoriesPage } from '../features/categories/CategoriesPage'
import { GoalsPage } from '../features/goals/GoalsPage'
import { HoldingsPage } from '../features/holdings/HoldingsPage'
import { RecurringPage } from '../features/recurring/RecurringPage'
import { DashboardPanels, InsightNote } from '../features/dashboard/DashboardPanels'
import { EntryDialog } from '../features/transactions/EntryDialog'
import { RecordsPanel } from '../features/transactions/RecordsPanel'
import { SettingsPage } from '../features/settings/SettingsPage'
import { currentMonth, monthLabel, shiftMonth } from '../shared/lib/format'
import { dueRecurring } from '../shared/lib/recurrence'
import { moneyIn } from '../shared/lib/currency'
import { APP_VERSION } from '../shared/lib/version'
import { Brand } from '../shared/ui/Brand'
import { Dialog } from '../shared/ui/Dialog'
import { Presence } from '../shared/ui/Presence'
import { Toast } from '../shared/ui/Toast'
import type { Draft, Entry, Filters, Kind, User, View } from '../shared/types/models'
import { errorText, getLocale, t } from '../shared/i18n/language'
import { entryLabel } from '../shared/i18n/labels'
import './workspace.css'
import './mobile.css'
import './motion.css'
import '../shared/i18n/i18n.css'

const navigation = [
  { id: 'overview', label: '收支總覽', mobile: '總覽', icon: LayoutDashboard, title: '生活收支，一目了然。' },
  { id: 'transactions', label: '收支紀錄', mobile: '紀錄', icon: BookOpen, title: '每一筆，都是生活。' },
  { id: 'accounts', label: '資金帳戶', mobile: '帳戶', icon: Wallet, title: '把每一份資金，安放好。' },
  { id: 'holdings', label: '持股', mobile: '持股', icon: TrendingUp, title: '每一筆買賣，都是選擇。' },
  { id: 'recurring', label: '定期交易', mobile: '定期', icon: CalendarClock, title: '把固定支出，交給提醒。' },
  { id: 'goals', label: '儲蓄目標', mobile: '目標', icon: Target, title: '為想要的未來，慢慢存。' },
  { id: 'insights', label: '統計分析', mobile: '分析', icon: BarChart3, title: '從數字，看見生活。' },
  { id: 'categories', label: '收支分類', mobile: '分類', icon: Tags, title: '為生活，找到合適的分類。' },
  { id: 'settings', label: '設定與匯出', mobile: '設定', icon: Settings, title: '你的資料，由你掌握。' },
] as const

const navigationGroups: { label: string; ids: readonly View[] }[] = [
  { label: '日常', ids: ['overview', 'transactions'] },
  { label: '資產', ids: ['accounts', 'holdings'] },
  { label: '規劃', ids: ['recurring', 'goals'] },
  { label: '工具', ids: ['insights', 'categories', 'settings'] },
]

const moreNavigationGroups: { label: string; ids: readonly View[] }[] = [
  { label: '資產', ids: ['holdings'] },
  { label: '規劃', ids: ['recurring', 'goals'] },
  { label: '工具', ids: ['insights', 'categories'] },
]

const moreViews = moreNavigationGroups.flatMap(group => group.ids)

export function Workspace({ user, isDemo, onLogout, onUnauthorized, onAccountDeleted }: { user: User; isDemo: boolean; onLogout: () => Promise<void>; onUnauthorized: (message: string) => void; onAccountDeleted: () => void }) {
  const [view, setView] = useState<View>('overview')
  const [filters, setFilters] = useState<Filters>({ month: currentMonth(), kind: '', category: '', account_id: '', q: '', page: 1 })
  const [query, setQuery] = useState('')
  const [editor, setEditor] = useState<Entry | 'new' | null>(null)
  const [initialType, setInitialType] = useState<Kind>('expense')
  const [deleting, setDeleting] = useState<Entry | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [help, setHelp] = useState(false)
  const [more, setMore] = useState(false)
  const [accountMenu, setAccountMenu] = useState(false)
  const [toast, setToast] = useState('')
  const contentRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0, behavior: 'instant' })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [view])
  useEffect(() => { const timer = setTimeout(() => setQuery(filters.q), 250); return () => clearTimeout(timer) }, [filters.q])
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 3500); return () => clearTimeout(timer) }, [toast])
  const store = useLedgerData(isDemo, { ...filters, q: query }, onUnauthorized)
  const selected = navigation.find(item => item.id === view)!
  const monthView = ['overview', 'transactions', 'insights'].includes(view)
  const userName = isDemo ? t(user.name) : user.name
  function navigate(next: View) {
    setView(next); setMore(false); setAccountMenu(false)
  }
  function selectMonth(month: string) {
    if (/^\d{4}-\d{2}$/.test(month) && Number(month.slice(0, 4)) >= 1900) setFilters(f => ({ ...f, month, page: 1 }))
  }
  function openNew(kind: Kind = 'expense') {
    if (!store.accounts.some(a => !a.archived && a.kind !== 'stock')) { setToast('請先建立一個可用於收支的資金帳戶。'); setView('accounts'); return }
    setInitialType(kind); setEditor('new')
  }
  async function save(draft: Draft, id?: string) {
    await store.saveEntry(draft, id)
    setEditor(null); setFilters(f => ({ ...f, month: draft.date.slice(0, 7), page: 1 }))
    setToast(id ? '已更新紀錄與帳戶餘額' : draft.type === 'transfer' ? '轉帳完成，兩個帳戶餘額已同步更新' : '已記下一筆日常，做得好！')
  }
  async function remove() {
    if (!deleting) return
    setDeleteBusy(true)
    try { await store.deleteEntry(deleting.id); setDeleting(null); setFilters(f => ({ ...f, page: 1 })); setToast('已刪除紀錄，帳戶餘額已同步還原') }
    catch (e) { setToast((e as Error).message) } finally { setDeleteBusy(false) }
  }
  async function logout() { try { await onLogout() } catch (e) { setToast((e as Error).message) } }

  return <div className="app-shell">
    <aside className="sidebar"><Brand /><div className="workspace-label">{t('我的日常空間')}</div><nav aria-label={t('主選單')}>{navigationGroups.map(group => <div className="nav-group" key={group.label}><p className="nav-group-label">{t(group.label)}</p>{group.ids.map(id => { const item = navigation.find(entry => entry.id === id)!; return <button key={item.id} className={view === item.id ? 'active' : ''} onClick={() => navigate(item.id)}><item.icon size={19} strokeWidth={1.7} /><span className="desktop-nav-label">{t(item.label)}</span><span className="mobile-nav-label">{t(item.mobile)}</span>{view === item.id && <span className="nav-dot" />}</button> })}</div>)}</nav><div className="sidebar-note"><span className="note-flower">✳</span><h3>{t('小小記錄，')}<br />{t('慢慢累積。')}</h3><p>{t('理想的生活，')}<br />{t('從了解自己的每一筆開始。')}</p><span className="note-line" /></div><div className="sidebar-bottom"><div className="user-profile"><div className="avatar">{userName.slice(0, 1)}</div><div><strong>{userName}</strong><span>{t(isDemo ? '示範帳本' : '我的個人帳本')}</span></div><button className="icon-button" aria-label={t(isDemo ? '離開示範' : '登出')} onClick={logout}><LogOut size={17} /></button></div></div></aside>
    <main className="main"><header className="topbar"><div className="breadcrumb">{t('我的日常')}<span>/</span><strong>{t(selected.label)}</strong></div><div className="mobile-brand"><Brand /></div><div className="topbar-right"><span className="today"><CalendarDays size={15} />{new Intl.DateTimeFormat(getLocale(), { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' }).format(new Date())}</span><span className="currency-label">{t('TWD 新臺幣')}<ChevronDown size={12} /></span><button className="topbar-help" type="button" aria-label={t('使用小指南')} title={t('使用小指南')} onClick={() => setHelp(true)}><CircleHelp size={16} /></button><button className={`mobile-menu-button ${view === 'settings' ? 'active' : ''}`} aria-label={t('帳號與設定')} aria-haspopup="dialog" onClick={() => setAccountMenu(true)}><span className="avatar">{userName.slice(0, 1)}</span></button></div></header>
      <div className="main-content" ref={contentRef}>{isDemo && <div className="demo-banner"><Sparkles size={15} /><span className="desktop-demo-copy">{t('正在探索示範帳本，變更僅保留於本次體驗。')}</span><span className="mobile-demo-copy">{t('示範帳本 · 變更不會保存')}</span><button onClick={logout}>{t('建立帳本')}<ArrowRight size={14} /></button></div>}
      <div className="page-view" key={view}><section className="page-heading"><div><span className="eyebrow greeting">HELLO, {userName.toUpperCase()}</span><h1><span className="desktop-page-title">{t(selected.title)}</span><span className="mobile-page-title">{t(selected.label)}</span></h1><p>{t('把每一筆日常，過成喜歡的模樣。')}</p></div>{monthView && <button className="button primary add-button" disabled={store.loading} onClick={() => openNew()}><Plus size={18} />{t('新增記帳')}<span className="key-hint">＋</span></button>}</section>
      {monthView && <section className="period-toolbar"><div className="period-picker"><button className="icon-button" aria-label={t('上一個月')} onClick={() => selectMonth(shiftMonth(filters.month, -1))}><ChevronLeft size={17} /></button><label className="month-control"><CalendarDays size={17} /><span>{monthLabel(filters.month)}</span><input type="month" aria-label={t('選擇月份')} value={filters.month} min="1900-01" max="9999-12" onChange={e => selectMonth(e.target.value)} /></label><button className="icon-button" aria-label={t('下一個月')} onClick={() => selectMonth(shiftMonth(filters.month, 1))}><ChevronRight size={17} /></button><button className={`this-month ${filters.month === currentMonth() ? 'current' : ''}`} onClick={() => selectMonth(currentMonth())}>{t('本月')}</button></div><span className="period-caption"><span className="live-dot" />{t(isDemo ? '示範資料' : '財務內容已加密儲存')}</span></section>}
      {store.error ? <div className="load-error" role="alert"><CircleHelp size={28} /><h3>{t('暫時無法取得帳本')}</h3><p>{errorText(store.error)}</p><button className="button secondary" onClick={store.reload}>{t('重新載入')}</button></div> : <div className={store.loading ? 'data-area is-loading' : 'data-area'} aria-busy={store.loading}>
        {view === 'overview' && dueRecurring(store.recurring) > 0 && <button className="recurring-alert" onClick={() => navigate('recurring')}><CalendarClock size={17} /><span>{t('有 {count} 筆定期交易待記錄', { count: dueRecurring(store.recurring) })}</span><ArrowRight size={16} /></button>}
        {(view === 'overview' || view === 'insights') && <div className={view === 'overview' ? 'overview-dashboard' : ''}><DashboardPanels summary={store.summary} categories={store.categories} month={filters.month} />{view === 'overview' && <button className="mobile-insights-link" onClick={() => navigate('insights')}><BarChart3 size={19} /><span>{t('看看錢花在哪裡')}<span>{t('收支趨勢與分類分析')}</span></span><ArrowRight size={18} /></button>}</div>}
        {(view === 'overview' || view === 'transactions') && <RecordsPanel store={store} filters={filters} onFilters={changes => setFilters(f => ({ ...f, ...changes }))} onEdit={setEditor} onDelete={setDeleting} onNew={() => openNew()} onViewAll={view === 'overview' ? () => navigate('transactions') : undefined} notify={setToast} />}
        {view === 'insights' && <InsightNote summary={store.summary} month={filters.month} categories={store.categories} />}
        {view === 'accounts' && <AccountsPage store={store} onTransfer={() => openNew('transfer')} notify={setToast} />}
        {view === 'holdings' && <HoldingsPage store={store} notify={setToast} />}
        {view === 'goals' && <GoalsPage store={store} notify={setToast} />}
        {view === 'recurring' && <RecurringPage store={store} notify={setToast} />}
        {view === 'categories' && <CategoriesPage store={store} notify={setToast} onDeleted={id => setFilters(filters => filters.category === id ? { ...filters, category: '', page: 1 } : filters)} />}
        {view === 'settings' && <SettingsPage store={store} isDemo={isDemo} notify={setToast} onAccountDeleted={onAccountDeleted} />}
      </div>}</div>
      {store.loading && !store.error && <div className="refresh-status" role="status"><Loader2 size={13} className="spin" />{t('更新帳本中')}</div>}
      <footer className="page-footer"><span><Leaf size={13} />{t('慢慢記，好好過。')}</span><span>MADE FOR YOUR EVERYDAY <span className="footer-star">✳</span>{t('日常')} Ledger <span className="app-version">{APP_VERSION}</span></span></footer></div>
    </main>
    <nav className="mobile-bottom-nav" aria-label={t('手機主選單')}>
      {navigation.slice(0, 2).map(item => <button key={item.id} aria-current={view === item.id ? 'page' : undefined} className={view === item.id ? 'active' : ''} onClick={() => navigate(item.id)}><item.icon size={22} /><span>{t(item.mobile)}</span></button>)}
      <button className="mobile-create" aria-label={t('記一筆')} disabled={store.loading || !!store.error} onClick={() => openNew()}><span><Plus size={24} /></span></button>
      <button aria-current={view === 'accounts' ? 'page' : undefined} className={view === 'accounts' ? 'active' : ''} onClick={() => navigate('accounts')}><Wallet size={22} /><span>{t('帳戶')}</span></button>
      <button aria-haspopup="dialog" aria-label={t('更多功能')} className={moreViews.includes(view) ? 'active' : ''} onClick={() => setMore(true)}><MoreHorizontal size={22} /><span>{t('更多')}</span></button>
    </nav>
    <Presence>{more && <Dialog title={t('更多功能')} onClose={() => setMore(false)} className="mobile-more-dialog"><div className="mobile-more-groups">{moreNavigationGroups.map(group => <section className="mobile-more-group" key={group.label}><p className="mobile-more-title">{t(group.label)}</p><div className="mobile-more-links">{group.ids.map(id => { const item = navigation.find(entry => entry.id === id)!; return <button key={item.id} aria-current={view === item.id ? 'page' : undefined} onClick={() => navigate(item.id)}><item.icon size={22} /><span>{t(item.label)}</span><ChevronRight size={18} /></button> })}</div></section>)}</div></Dialog>}</Presence>
    <Presence>{accountMenu && <Dialog title={t('帳號與設定')} onClose={() => setAccountMenu(false)} className="mobile-more-dialog"><div className="mobile-menu-profile"><span className="avatar">{userName.slice(0, 1)}</span><div><strong>{userName}</strong><p>{t(isDemo ? '示範帳本' : '我的個人帳本')} · {t('TWD 新臺幣')}</p></div></div><div className="mobile-more-links"><button aria-current={view === 'settings' ? 'page' : undefined} onClick={() => navigate('settings')}><Settings size={22} /><span>{t('設定與匯出')}</span><ChevronRight size={18} /></button><button onClick={() => { setAccountMenu(false); setHelp(true) }}><CircleHelp size={22} /><span>{t('使用小指南')}</span><ChevronRight size={18} /></button><button onClick={() => { setAccountMenu(false); void logout() }}><LogOut size={22} /><span>{t(isDemo ? '離開示範帳本' : '登出帳號')}</span><ChevronRight size={18} /></button></div></Dialog>}</Presence>
    <Presence>{editor && <EntryDialog entry={editor === 'new' ? null : editor} initialType={initialType} accounts={store.accounts} categories={store.categories} month={filters.month} onClose={() => setEditor(null)} onSave={save} />}</Presence>
    <Presence>{deleting && <Dialog title="要刪除這筆紀錄嗎？" onClose={() => { if (!deleteBusy) setDeleting(null) }} className="small-dialog"><p className="delete-description">{entryLabel(deleting, store.categories)}<strong>{moneyIn(deleting.amount, deleting.currency)}</strong></p><p className="muted">{t('刪除後無法復原。帳戶餘額會同步重算；刪除轉帳將同時還原兩個帳戶的影響。')}</p><div className="dialog-actions"><button className="button secondary" disabled={deleteBusy} onClick={() => setDeleting(null)}>{t('保留紀錄')}</button><button className="button danger" disabled={deleteBusy} onClick={remove}>{deleteBusy ? <Loader2 size={16} className="spin" /> : <Trash2 size={16} />}{t('確認刪除')}</button></div></Dialog>}</Presence>
    <Presence>{help && <Dialog title="和日常一起，好好記帳。" onClose={() => setHelp(false)}><div className="help-content">
      <p><strong>{t('01 · 找到你要的功能')}</strong>{t('桌面側欄依「日常、資產、規劃、工具」分組，右上角可開啟「使用小指南」。手機底部是「總覽／紀錄／記一筆／帳戶／更多」，更多包含持股、定期交易、儲蓄目標、統計分析與收支分類；右上角頭像可開啟「帳號與設定」，前往設定、使用指南或登出。')}</p>
      <p><strong>{t('02 · 建立資金帳戶')}</strong>{t('在「資金帳戶」建立現金、銀行、電子錢包、信用卡或股票帳戶，選擇幣別；一般帳戶可設定期初餘額（信用卡未繳金額填負數）。可自訂帳戶分類、隱藏、封存或排除淨資產；封存帳戶仍計入淨資產，隱藏只是預設收起。股票帳戶僅持有股票，不能用於收支、轉帳或定期交易。')}</p>
      <p><strong>{t('03 · 整理收支分類')}</strong>{t('在「收支分類」建立收入與支出分類，自訂名稱、圖示與顏色。預設已涵蓋餐飲、交通、帳單、旅遊、保險、寵物、育兒等常見項目；分類變多時可用搜尋與封存篩選快速整理。未被使用的分類可刪除；已被紀錄使用的分類可封存，歷史保持不變，也能取消封存。')}</p>
      <p><strong>{t('04 · 記下收支與轉帳')}</strong>{t('按「新增記帳」記錄收入、支出或轉帳，填寫金額、日期、付款方式與備註。收入／支出需選資金帳戶與分類；轉帳需選不同且同幣別的帳戶，只移動餘額、不列入收支。收支紀錄可切換月份、搜尋、依種類／帳戶／分類篩選、分頁，並匯出當月 CSV；編輯或刪除後餘額會自動重算。')}</p>
      <p><strong>{t('05 · 管理持股')}</strong>{t('在「持股」管理股票帳戶。若只有目前股數與成本，先用「期初持股」開始；買進填含手續費的總交割金額，賣出填扣除手續費與稅費後實際入帳的金額。也可記錄現金股利、股票股利與股票分割，系統會計算平均成本、已實現與未實現損益；市值依最近收盤價估算，報價失敗時沿用舊價或標示缺漏。')}</p>
      <p><strong>{t('06 · 設定儲蓄目標')}</strong>{t('在「儲蓄目標」建立目標並連結一個帳戶，設定目標金額與選填日期。進度直接跟著該帳戶目前餘額或股票市值，不會另外扣款或鎖定資金；每個帳戶限一個目標。')}</p>
      <p><strong>{t('07 · 安排定期交易')}</strong>{t('在「定期交易」設定收入、支出或轉帳的頻率（每週／每月／每年）、開始日與提前提醒天數。到期後按「記錄本期」才寫入帳本，按「跳過本期」只推進日期；暫停後不再提醒，系統不會自動扣款。')}</p>
      <p><strong>{t('08 · 看懂總覽與分析')}</strong>{t('「收支總覽」顯示本月收入、支出、結餘、儲蓄率、收支趨勢、分類分佈與最近紀錄；「統計分析」提供同一月份的分析與觀察。用上方月份選擇器切換月份。')}</p>
      <p><strong>{t('09 · 調整設定與備份')}</strong>{t('「設定與匯出」可切換繁體中文／English、匯出完整 JSON 帳本與變更登入密碼；收支紀錄另可匯出當月 CSV。語言偏好保存在此瀏覽器，切換不會改動自訂名稱或帳本內容。')}</p>
      <p><strong>{t('10 · 示範帳本與隱私')}</strong>{t('示範帳本可自由試用，變更只保留在本次瀏覽階段；註冊建立帳本後才有永久資料。每個帳號有獨立帳本，財務內容加密儲存，外幣與股票市值會換算為 TWD。')}</p>
      <div className="help-tip"><Leaf size={18} />{t('每個帳號都有獨立帳本；期初餘額與轉帳不算收支，轉帳手續費請另記一筆支出。外幣與股票市值會換算為 TWD。')}</div>
    </div><button className="button primary full-width" onClick={() => setHelp(false)}>{t('知道了，開始記錄')}<ArrowRight size={17} /></button></Dialog>}</Presence>
    <Presence>{toast && <Toast key={toast} message={toast} onClose={() => setToast('')} />}</Presence>
  </div>
}
