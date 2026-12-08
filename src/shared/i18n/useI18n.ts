import { useSyncExternalStore } from 'react'
import { getLanguageSnapshot, setLanguagePreference, subscribeLanguage, t } from './language'

export function useI18n() {
  const state = useSyncExternalStore(subscribeLanguage, getLanguageSnapshot, getLanguageSnapshot)
  return { ...state, t, setLanguagePreference }
}
