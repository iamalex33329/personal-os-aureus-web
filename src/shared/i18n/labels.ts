import type { Account, Category, Entry } from '../types/models'
import { t } from './language'

/** Translate system labels, while preserving names and notes entered by the user. */
export const categoryLabel = (category: Category | undefined, fallback = '') => category ? category.is_default ? t(category.name) : category.name : fallback
export const accountLabel = (account: Account | undefined, fallback = '') => account ? account.is_default ? t(account.name) : account.name : fallback
export const entryLabel = (entry: Entry, categories: Category[]) => entry.note ? entry.demo_note ? t(entry.note) : entry.note : entry.type === 'transfer' ? t('帳戶轉帳') : categoryLabel(categories.find(category => category.id === entry.category_id), entry.category)
