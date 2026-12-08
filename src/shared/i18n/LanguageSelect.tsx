import { Languages } from 'lucide-react'
import { useI18n } from './useI18n'
import type { LanguagePreference } from './language'

export function LanguageSelect({ compact = false }: { compact?: boolean }) {
  const { t, preference, setLanguagePreference } = useI18n()
  return <label className={`language-select ${compact ? 'language-select-compact' : ''}`}>
    <span>{compact ? <Languages size={17} aria-hidden="true" /> : t('語言偏好')}</span>
    <select aria-label={t('顯示語言')} value={preference} onChange={event => setLanguagePreference(event.target.value as LanguagePreference)}>
      <option value="zh-TW">繁體中文</option><option value="en">English</option>
    </select>
  </label>
}
