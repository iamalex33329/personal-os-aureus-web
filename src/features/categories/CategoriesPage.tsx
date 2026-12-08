import { useState, type FormEvent } from 'react'
import { Archive, Check, Loader2, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import type { Category } from '../../shared/types/models'
import type { LedgerStore } from '../../app/useLedgerData'
import { Dialog } from '../../shared/ui/Dialog'
import { Presence } from '../../shared/ui/Presence'
import { categoryIcons, CategoryIcon, defaultCategoryIcon } from '../../shared/ui/CategoryIcon'
import { ApiError } from '../../shared/api/client'
import { errorText, t } from '../../shared/i18n/language'
import { categoryLabel } from '../../shared/i18n/labels'
import './categories.css'

function CategoryDialog({ category, onClose, onSave, onDelete }: { category: Category | null; onClose: () => void; onSave: LedgerStore['saveCategory']; onDelete: (category: Category) => void }) {
  const [initialName] = useState(() => categoryLabel(category || undefined))
  const [name, setName] = useState(initialName)
  const [color, setColor] = useState(category?.color || '#80a992')
  const [icon, setIcon] = useState(categoryIcons.find(item => item.id === category?.icon)?.id || defaultCategoryIcon(category?.name || ''))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget)
    setBusy(true); setError('')
    const enteredName = String(data.get('name')).trim()
    try { await onSave({ name: category?.is_default && enteredName === initialName ? category.name : enteredName, type: category?.type || data.get('type') as Category['type'], color, icon, archived: data.get('archived') === 'on' }, category?.id); onClose() }
    catch (e) { setError((e as Error).message); setBusy(false) }
  }
  return <Dialog title={category ? '編輯收支分類' : '建立收支分類'} className="category-dialog" onClose={() => { if (!busy) onClose() }}>
    <form onSubmit={submit}><div className="category-form-fields">
      <label>{t('分類名稱')}<input name="name" autoFocus value={name} onChange={event => setName(event.target.value)} placeholder={t('請輸入分類名稱')} required maxLength={40} /></label>
      <div className="form-grid"><label>{t('收支種類')}<select name="type" defaultValue={category?.type || 'expense'} disabled={!!category}><option value="expense">{t('支出')}</option><option value="income">{t('收入')}</option></select></label><label>{t('辨識顏色')}<input className="color-input" name="color" type="color" value={color} onChange={event => setColor(event.target.value)} /></label></div>
      <div className="category-preview" role="group" aria-label={t('分類預覽')}><CategoryIcon category={name} icon={icon} color={color} /><div><strong>{name.trim() || t('分類預覽')}</strong><span>{t('圖示與顏色會同步顯示於記帳及收支紀錄')}</span></div></div>
      <fieldset className="category-icon-picker" disabled={busy}><legend>{t('分類圖示')}</legend><div>{categoryIcons.map(item => <button type="button" key={item.id} className={icon === item.id ? 'selected' : ''} aria-label={t(item.label)} title={t(item.label)} aria-pressed={icon === item.id} onClick={() => setIcon(item.id)}><item.icon size={20} strokeWidth={1.7} aria-hidden="true" /></button>)}</div></fieldset>
      <p className="field-hint">{t('分類名稱、圖示與顏色可調整，歷史紀錄會同步更新。建立後不可變更收支種類。')}</p>
      {category && <label className="checkbox-label"><input type="checkbox" name="archived" defaultChecked={category.archived} /><span><strong>{t('封存分類')}</strong><span>{t('保留歷史，不再出現在新增選項')}</span></span></label>}
      {category && <button type="button" className="category-delete-link" disabled={busy} onClick={() => onDelete(category)}><Trash2 size={16} />{t('刪除此分類')}</button>}
      {error && <div role="alert" className="error-message">{errorText(error)}</div>}
    </div><div className="dialog-actions"><button type="button" className="button secondary" disabled={busy} onClick={onClose}>{t('取消')}</button><button className="button primary" disabled={busy}>{busy ? <Loader2 size={16} className="spin" /> : <Check size={16} />}{t('儲存分類')}</button></div></form>
  </Dialog>
}

function DeleteCategoryDialog({ category, onClose, onDelete, onArchive }: { category: Category; onClose: () => void; onDelete: () => Promise<void>; onArchive: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [blocked, setBlocked] = useState(false)
  async function confirm(action: () => Promise<void>) {
    setBusy(true); setError('')
    try { await action() }
    catch (error) {
      setError((error as Error).message)
      if (error instanceof ApiError && error.status === 409) setBlocked(true)
    } finally { setBusy(false) }
  }
  return <Dialog title="刪除收支分類？" className="small-dialog" onClose={() => { if (!busy) onClose() }}>
    <div className="category-preview"><CategoryIcon category={category.name} color={category.color} icon={category.icon} /><div><strong>{categoryLabel(category)}</strong><span>{t('刪除後無法復原')}</span></div></div>
    <p className="muted category-delete-description">{t('只會刪除此分類，不會刪除收支紀錄。')}</p>
    {error && <div className="error-message" role="alert">{errorText(error)}</div>}
    <div className="dialog-actions"><button className="button secondary" disabled={busy} onClick={onClose}>{t(blocked ? '返回分類' : '取消')}</button>
      {!blocked && <button className="button danger" disabled={busy} onClick={() => void confirm(onDelete)}>{busy ? <Loader2 size={16} className="spin" /> : <Trash2 size={16} />}{t('確認刪除分類')}</button>}
      {blocked && !category.archived && <button className="button primary" disabled={busy} onClick={() => void confirm(onArchive)}>{busy ? <Loader2 size={16} className="spin" /> : <Archive size={16} />}{t('改為封存')}</button>}
    </div>
  </Dialog>
}

export function CategoriesPage({ store, notify, onDeleted }: { store: LedgerStore; notify: (message: string) => void; onDeleted?: (id: string) => void }) {
  const [editor, setEditor] = useState<Category | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Category | null>(null)
  const [query, setQuery] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const term = query.trim().toLocaleLowerCase()
  const archivedCount = store.categories.filter(category => category.archived).length
  function visibleCategories(type: Category['type']) {
    return store.categories.filter(category => category.type === type && (showArchived || !category.archived) && (!term || `${category.name} ${categoryLabel(category)}`.toLocaleLowerCase().includes(term))).sort((a, b) => Number(a.archived) - Number(b.archived))
  }
  function requestDelete(category: Category) { setEditor(null); setDeleting(category) }
  return <section>
    <div className="feature-toolbar"><div><h2>{t('讓分類，更像你的生活。')}</h2><p>{t('自訂名稱、圖示與顏色；未使用的分類可刪除，已使用的可封存。')}</p></div><button className="button primary" onClick={() => setEditor('new')}><Plus size={16} />{t('建立分類')}</button></div>
    <div className="category-filter-bar"><div className="search-input category-search"><Search size={17} aria-hidden="true" /><input value={query} onChange={event => setQuery(event.target.value)} placeholder={t('搜尋分類')} aria-label={t('搜尋分類')} maxLength={40} />{query && <button type="button" aria-label={t('清除搜尋')} onClick={() => setQuery('')}><X size={15} aria-hidden="true" /></button>}</div>{archivedCount > 0 && <button type="button" className={`button secondary category-archive-toggle ${showArchived ? 'active' : ''}`} aria-pressed={showArchived} onClick={() => setShowArchived(value => !value)}><Archive size={14} aria-hidden="true" />{t(showArchived ? '隱藏封存分類' : '顯示封存分類（{count}）', { count: archivedCount })}</button>}</div>
    <div className="category-management-grid">{(['expense', 'income'] as const).map(type => {
      const categories = visibleCategories(type)
      return <article className="panel category-management" key={type}>
        <div className="panel-heading"><h2>{t(type === 'expense' ? '支出分類' : '收入分類')}<span className="count-badge">{categories.length}</span></h2></div>
        <div className="category-management-list">{categories.map(c => <div className={c.archived ? 'archived-row' : ''} key={c.id}>
          <CategoryIcon category={c.name} color={c.color} icon={c.icon} /><div className="category-row-label"><strong>{categoryLabel(c)}</strong>{c.archived && <span className="archive-badge"><Archive size={11} />{t('已封存')}</span>}</div>
          <div className="category-row-actions"><button className="icon-button" aria-label={t('編輯分類{name}', { name: categoryLabel(c) })} title={t('編輯')} onClick={() => setEditor(c)}><Pencil size={15} /></button><button className="icon-button delete-action" aria-label={t('刪除分類{name}', { name: categoryLabel(c) })} title={t('刪除')} onClick={() => requestDelete(c)}><Trash2 size={15} /></button></div>
        </div>)}{!categories.length && <p className="category-empty">{t(store.categories.some(c => c.type === type) ? '找不到符合的分類。' : type === 'expense' ? '尚未建立支出分類。' : '尚未建立收入分類。')}</p>}</div>
      </article>
    })}</div>
    <Presence>{editor && <CategoryDialog category={editor === 'new' ? null : editor} onClose={() => setEditor(null)} onDelete={requestDelete} onSave={async (draft, id) => { await store.saveCategory(draft, id); notify('已儲存收支分類') }} />}</Presence>
    <Presence>{deleting && <DeleteCategoryDialog category={deleting} onClose={() => setDeleting(null)} onDelete={async () => {
      await store.deleteCategory(deleting.id); onDeleted?.(deleting.id); setDeleting(null); notify('已刪除分類')
    }} onArchive={async () => {
      await store.saveCategory({ name: deleting.name, type: deleting.type, color: deleting.color, icon: deleting.icon, archived: true }, deleting.id)
      setDeleting(null); notify('已封存分類，歷史紀錄仍會保留')
    }} />}</Presence>
  </section>
}
