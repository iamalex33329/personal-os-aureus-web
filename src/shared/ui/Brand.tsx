import { BookOpen, Loader2 } from 'lucide-react'
import { t } from '../i18n/language'

export function Brand({ light = false }: { light?: boolean }) {
  return <div className={`brand ${light ? 'brand-light' : ''}`}><span className="brand-mark"><BookOpen size={22} strokeWidth={1.6} /></span><span>{t('日常')}<span className="brand-en">Ledger</span></span></div>
}

export function Loading({ text = '整理你的日常中…' }: { text?: string }) {
  return <div className="loading"><Loader2 className="spin" size={23} /><span>{t(text)}</span></div>
}
