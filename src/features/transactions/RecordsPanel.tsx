import { useState } from 'react'
import { ArrowDownToLine, BookOpen, ChevronDown, ChevronLeft, ChevronRight, Loader2, Pencil, Plus, Search, SlidersHorizontal, Trash2, X } from 'lucide-react'
import type { LedgerStore } from '../../app/useLedgerData'
import type { Entry, Filters } from '../../shared/types/models'
import { dateLabel, kindLabel } from '../../shared/lib/format'
import { moneyIn } from '../../shared/lib/currency'
import { CategoryIcon } from '../../shared/ui/CategoryIcon'
import { t } from '../../shared/i18n/language'
import { accountLabel, categoryLabel, entryLabel } from '../../shared/i18n/labels'

export function RecordsPanel({ store, filters, onFilters, onEdit, onDelete, onNew, onViewAll, notify }: { store: LedgerStore; filters: Filters; onFilters: (changes: Partial<Filters>) => void; onEdit: (entry: Entry) => void; onDelete: (entry: Entry) => void; onNew: () => void; onViewAll?: () => void; notify: (message: string) => void }) {
  const [exportBusy, setExportBusy] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const { records, categories, accounts, loading } = store
  const { kind, category, account_id, q, page } = filters
  const activeFilters = !!(kind || category || account_id || q)
  const entryCategory = (entry: Entry) => entry.type === 'transfer' ? t('帳戶轉帳') : categoryLabel(categories.find(item => item.id === entry.category_id), entry.category)
  const entryAccount = (id: string | null, fallback: string) => accountLabel(accounts.find(item => item.id === id), fallback)
  function renderCategoryIcon(entry: Entry) {
    const appearance = categories.find(item => item.id === entry.category_id)
    return <CategoryIcon category={entry.category} color={appearance?.color} icon={appearance?.icon} />
  }
  const preview = !!onViewAll && !activeFilters && page === 1
  const groupedRecords = Array.from((preview ? records.items.slice(0, 4) : records.items).reduce((groups, entry) => {
    const entries = groups.get(entry.date) || []
    entries.push(entry); groups.set(entry.date, entries)
    return groups
  }, new Map<string, Entry[]>()))
  async function exportCsv() {
    setExportBusy(true)
    try { await store.exportData('csv'); notify('已匯出本月完整紀錄') }
    catch (e) { notify((e as Error).message) } finally { setExportBusy(false) }
  }
  return <section className={`panel records-panel ${preview ? 'is-preview' : ''}`}>
    <div className="panel-heading records-heading"><div><h2><span className="records-full-title">{t('日常收支紀錄')}</span>{preview && <span className="mobile-preview-title">{t('最近紀錄')}</span>}<span className="count-badge">{records.total}</span></h2><p>{t('每一筆，都是認真生活的證明。')}</p></div>{preview && <button className="mobile-view-all" onClick={onViewAll}>{t('全部紀錄')}<ChevronRight size={15} /></button>}<button className="button export-button" onClick={exportCsv} disabled={exportBusy}>{exportBusy ? <Loader2 size={15} className="spin" /> : <ArrowDownToLine size={15} />}{t('匯出 CSV')}</button></div>
    <div className="records-toolbar"><div className="filter-tabs">{[{ value: '', label: '全部' }, { value: 'expense', label: '支出' }, { value: 'income', label: '收入' }, { value: 'transfer', label: '轉帳' }].map(tab => <button key={tab.value} aria-pressed={kind === tab.value} className={kind === tab.value ? 'active' : ''} onClick={() => onFilters({ kind: tab.value, category: '', page: 1 })}>{t(tab.label)}</button>)}</div>
      <div className={`records-filters ${showFilters ? 'filters-expanded' : ''}`}><div className="search-input"><Search size={18} /><input placeholder={t('搜尋收支紀錄')} aria-label={t('搜尋收支紀錄')} maxLength={100} value={q} onChange={e => onFilters({ q: e.target.value, page: 1 })} />{q && <button aria-label={t('清除搜尋')} onClick={() => onFilters({ q: '', page: 1 })}><X size={16} /></button>}</div>
        <button className={`mobile-filter-button ${category || account_id ? 'has-filters' : ''}`} aria-expanded={showFilters} aria-label={t('帳戶與分類篩選')} onClick={() => setShowFilters(!showFilters)}><SlidersHorizontal size={19} />{t('篩選')}{(category || account_id) && <span className="filter-indicator" />}</button>
        <select className="category-select" aria-label={t('篩選帳戶')} value={account_id} onChange={e => onFilters({ account_id: e.target.value, page: 1 })}><option value="">{t('所有帳戶')}</option>{accounts.filter(a => a.kind !== 'stock').map(a => <option key={a.id} value={a.id}>{accountLabel(a)}</option>)}</select>
        <select className="category-select" aria-label={t('篩選分類')} value={category} onChange={e => onFilters({ category: e.target.value, page: 1 })} disabled={kind === 'transfer'}><option value="">{t('所有分類')}</option>{categories.filter(c => !kind || c.type === kind).map(c => <option key={c.id} value={c.id}>{categoryLabel(c)}</option>)}</select>
        {(category || account_id) && <button className="mobile-clear-filters" onClick={() => onFilters({ category: '', account_id: '', page: 1 })}>{t('清除帳戶與分類篩選')}<X size={15} /></button>}
      </div>
    </div>
    <div className="mobile-records">{groupedRecords.map(([date, entries]) => <section className="record-day" key={date}>
      <h3><time dateTime={date}>{dateLabel(date, { month: 'long', day: 'numeric', weekday: 'short' })}</time><span>{t('筆數：{count}', { count: entries.length })}</span></h3>
      {entries.map(entry => <details className="mobile-record" key={entry.id}><summary>{renderCategoryIcon(entry)}<span className="mobile-record-copy"><strong>{entryLabel(entry, categories)}</strong><span>{entry.type === 'transfer' ? `${entryAccount(entry.account_id, entry.account_name)} → ${entryAccount(entry.to_account_id, entry.to_account_name)}` : `${entryCategory(entry)} · ${entryAccount(entry.account_id, entry.account_name)}`}</span></span><span className={`mobile-record-amount ${entry.type}`}><span className="sr-only">{t(kindLabel[entry.type])} </span>{entry.type === 'income' ? '+' : entry.type === 'expense' ? '−' : '↔'}{moneyIn(entry.amount, entry.currency)}</span><ChevronDown className="record-expand-icon" size={16} /></summary>
        <div className="mobile-record-detail"><dl><div><dt>{t('日期')}</dt><dd>{dateLabel(entry.date)}</dd></div><div><dt>{t(entry.type === 'transfer' ? '交易種類' : '付款方式')}</dt><dd>{t(entry.type === 'transfer' ? '帳戶轉帳' : entry.payment)}</dd></div></dl><div className="mobile-record-actions"><button onClick={() => onEdit(entry)} aria-label={t('編輯{name}', { name: entryLabel(entry, categories) })}><Pencil size={17} />{t('編輯紀錄')}</button><button className="delete-action" onClick={() => onDelete(entry)} aria-label={t('刪除{name}', { name: entryLabel(entry, categories) })}><Trash2 size={17} />{t('刪除')}</button></div></div>
      </details>)}
    </section>)}</div>
    <div className="table-wrap"><table><thead><tr><th>{t('收支項目／帳戶')}</th><th>{t('日期')}</th><th>{t('分類')}</th><th>{t('付款方式')}</th><th className="amount-column">{t('金額')}</th><th><span className="sr-only">{t('操作')}</span></th></tr></thead><tbody>{records.items.map(entry => <tr key={entry.id}><td><div className="entry-description">{renderCategoryIcon(entry)}<div><strong>{entryLabel(entry, categories)}</strong><span>{entryAccount(entry.account_id, entry.account_name)}{entry.type === 'transfer' ? ` → ${entryAccount(entry.to_account_id, entry.to_account_name)}` : ` · ${t(kindLabel[entry.type])}`}<span className="mobile-date"> · {dateLabel(entry.date, { month: 'numeric', day: 'numeric' })}</span></span></div></div></td><td className="date-cell">{dateLabel(entry.date)}</td><td><span className="table-category">{entryCategory(entry)}</span></td><td className="payment-cell">{t(entry.payment)}</td><td className={`entry-amount ${entry.type}`}>{entry.type === 'income' ? '+' : entry.type === 'expense' ? '−' : '↔'} {moneyIn(entry.amount, entry.currency)}</td><td><div className="row-actions"><button className="icon-button" aria-label={t('編輯{name}', { name: entryLabel(entry, categories) })} title={t('編輯')} onClick={() => onEdit(entry)}><Pencil size={14} /></button><button className="icon-button delete-action" aria-label={t('刪除{name}', { name: entryLabel(entry, categories) })} title={t('刪除')} onClick={() => onDelete(entry)}><Trash2 size={14} /></button></div></td></tr>)}</tbody></table>
      {!records.items.length && <div className="empty-state"><div><BookOpen size={28} strokeWidth={1.3} /></div><h3>{t(activeFilters ? '沒有找到符合的紀錄' : '生活的第一筆，從這裡開始。')}</h3><p>{t(activeFilters ? '試試其他關鍵字、帳戶或分類吧。' : '一杯咖啡、一份午餐，每個小日常都值得記錄。')}</p><button className="button secondary" onClick={() => activeFilters ? onFilters({ kind: '', category: '', account_id: '', q: '', page: 1 }) : onNew()}>{t(activeFilters ? '清除篩選' : '記下第一筆')}<Plus size={15} /></button></div>}
    </div>
    <div className="table-footer"><span>{t('共 {count} 筆紀錄', { count: records.total })}{records.total > 0 && t(' · 顯示 {start}–{end} 筆', { start: (page - 1) * 10 + 1, end: Math.min(page * 10, records.total) })}</span><div className="pagination"><button className="icon-button" aria-label={t('上一頁')} disabled={page <= 1 || loading} onClick={() => onFilters({ page: page - 1 })}><ChevronLeft size={16} /></button><span>{page} <span>/ {Math.max(1, Math.ceil(records.total / 10))}</span></span><button className="icon-button" aria-label={t('下一頁')} disabled={page >= Math.ceil(records.total / 10) || loading} onClick={() => onFilters({ page: page + 1 })}><ChevronRight size={16} /></button></div></div>
  </section>
}
