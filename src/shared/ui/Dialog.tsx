import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { usePresence } from './Presence'
import { t } from '../i18n/language'

let openDialogs = 0
let originalBodyOverflow = ''
let returnFocus: HTMLElement | null = null

export function Dialog({ title, children, onClose, className = '' }: { title: string; children: ReactNode; onClose: () => void; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  const { isPresent, onExitComplete } = usePresence()
  useEffect(() => {
    const dialog = ref.current!
    const previousFocus = document.activeElement as HTMLElement | null
    dialog.showModal()
    if (openDialogs === 0) {
      originalBodyOverflow = document.body.style.overflow
      returnFocus = previousFocus
    }
    openDialogs += 1
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      openDialogs -= 1
      if (openDialogs === 0) {
        document.body.style.overflow = originalBodyOverflow
        if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true })
        returnFocus = null
      }
    }
  }, [])
  useEffect(() => { if (ref.current) ref.current.inert = !isPresent }, [isPresent])
  return <dialog ref={ref} className={`dialog ${className}`} data-state={isPresent ? 'entering' : 'exiting'} onAnimationEnd={event => {
    if (event.target === event.currentTarget && !isPresent && event.animationName === 'ledger-dialog-out') onExitComplete()
  }} onCancel={e => { e.preventDefault(); if (isPresent) onClose() }} onClick={e => {
    if (!isPresent) return
    if (e.target === e.currentTarget) { const r = e.currentTarget.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose() }
  }} aria-label={t(title)}><div className="dialog-heading"><div><span className="eyebrow">A MOMENT TO REMEMBER</span><h2>{t(title)}</h2></div><button className="icon-button" aria-label={t('關閉')} onClick={onClose}><X size={20} /></button></div>{children}</dialog>
}
