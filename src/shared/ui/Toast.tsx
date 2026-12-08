import { Check, X } from 'lucide-react'
import { usePresence } from './Presence'
import { errorText, t } from '../i18n/language'

export function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  const { isPresent, onExitComplete } = usePresence()
  return <div className="toast" role="status" data-state={isPresent ? 'entering' : 'exiting'} onAnimationEnd={event => {
    if (event.target === event.currentTarget && !isPresent && event.animationName === 'ledger-toast-out') onExitComplete()
  }}><Check size={16} />{errorText(message)}<button aria-label={t('關閉通知')} disabled={!isPresent} onClick={onClose}><X size={14} /></button></div>
}
