import { english } from './messages'

export type Language = 'zh-TW' | 'en'
export type LanguagePreference = Language
const storageKey = 'ledger.language'
const listeners = new Set<() => void>()

function validPreference(value: string | null): Language | null {
  return value === 'en' || value === 'zh-TW' ? value : null
}

export function detectLanguage(languages: readonly string[]): Language {
  for (const language of languages) {
    if (/^zh(?:-|$)/i.test(language)) return 'zh-TW'
    if (/^en(?:-|$)/i.test(language)) return 'en'
  }
  return 'en'
}

function storedPreference(): Language | null {
  try { return validPreference(localStorage.getItem(storageKey)) } catch { return null }
}
function deviceLanguage() {
  return detectLanguage(typeof navigator === 'undefined' ? ['en'] : navigator.languages?.length ? navigator.languages : [navigator.language])
}
function persistPreference(language: Language) {
  try { localStorage.setItem(storageKey, language) } catch { /* Still use the language when storage is unavailable. */ }
}

const stored = storedPreference()
const initialPreference = stored ?? deviceLanguage()
if (!stored) persistPreference(initialPreference)
let snapshot = { preference: initialPreference, language: initialPreference }
export const getLanguageSnapshot = () => snapshot
export const getLanguage = () => snapshot.language
export const getLocale = () => getLanguage() === 'en' ? 'en-US' : 'zh-TW'

function notify() {
  updateDocumentLanguage()
  listeners.forEach(listener => listener())
}

export function setLanguagePreference(value: LanguagePreference) {
  const language = validPreference(value) ?? deviceLanguage()
  persistPreference(language)
  if (snapshot.preference === language) return
  snapshot = { preference: language, language }
  notify()
}
export function subscribeLanguage(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function t(message: string, values: Record<string, string | number> = {}): string {
  const translated = getLanguage() === 'en' && Object.hasOwn(english, message) ? english[message] : message
  return translated.replace(/\{(\w+)\}/g, (token, key: string) => Object.hasOwn(values, key) ? String(values[key]) : token)
}

export function errorText(message: string): string {
  const configuration = /^服務尚未完成安全設定：(.+)。$/.exec(message)
  if (configuration) return t('服務尚未完成安全設定：{name}。', { name: configuration[1] })
  const translated = t(message)
  return getLanguage() === 'en' && /[\u3400-\u9fff]/.test(translated) ? t('操作失敗，請稍後再試。') : translated
}

export function updateDocumentLanguage() {
  if (typeof document === 'undefined') return
  document.documentElement.lang = getLanguage() === 'en' ? 'en' : 'zh-Hant'
  document.title = t('日常 Ledger · 把生活，記得剛剛好')
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('日常 Ledger — 讓每一筆收支，都成為理想生活的起點。簡單、清楚的個人記帳工具。'))
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) {
      const preference = storedPreference() ?? deviceLanguage()
      if (preference !== snapshot.preference) {
        snapshot = { preference, language: preference }
        notify()
      }
    }
  })
  updateDocumentLanguage()
}
