import { useState } from 'react'
import { Search, X } from 'lucide-react'
import type { Category } from '../types/models'
import { t } from '../i18n/language'
import { categoryLabel } from '../i18n/labels'
import { CategoryIcon } from './CategoryIcon'
import './CategoryPicker.css'

export function CategoryPicker({ categories, selected, onSelect }: { categories: Category[]; selected: string; onSelect: (id: string) => void }) {
  const [query, setQuery] = useState('')
  const term = query.trim().toLocaleLowerCase()
  const visible = categories.filter(category => !term || `${category.name} ${categoryLabel(category)}`.toLocaleLowerCase().includes(term))
  return <fieldset className="category-picker">
    <legend>{t('選擇分類')}</legend>
    <div className="category-picker-search"><Search size={16} aria-hidden="true" /><input type="search" value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') event.preventDefault() }} placeholder={t('搜尋分類')} aria-label={t('搜尋分類')} maxLength={40} />{query && <button type="button" aria-label={t('清除搜尋')} onClick={() => setQuery('')}><X size={15} aria-hidden="true" /></button>}</div>
    <div className="category-picker-grid">{visible.map(category => <button type="button" className={selected === category.id ? 'selected' : ''} key={category.id} onClick={() => onSelect(category.id)}><CategoryIcon category={category.name} color={category.color} icon={category.icon} /><span>{categoryLabel(category)}</span></button>)}</div>
    {!visible.length && <p className="field-hint category-picker-empty">{t(term ? '找不到符合的分類。' : '請先前往「分類」建立此種類的分類。')}</p>}
  </fieldset>
}
