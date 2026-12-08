import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'

const PresenceContext = createContext({ isPresent: true, onExitComplete: () => {} })

/** Keep an overlay mounted until its exit animation finishes. */
export function Presence({ children }: { children: ReactNode }) {
  const isPresent = !!children
  const [retained, setRetained] = useState(children)
  const onExitComplete = useCallback(() => setRetained(null), [])

  useEffect(() => { if (children) setRetained(children) }, [children])
  useEffect(() => {
    if (isPresent || !retained) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onExitComplete()
      return
    }
    // Also finish if an animation is interrupted or the tab is backgrounded.
    const timer = setTimeout(onExitComplete, 240)
    return () => clearTimeout(timer)
  }, [isPresent, retained, onExitComplete])

  const content = children || retained
  return content ? <PresenceContext.Provider value={{ isPresent, onExitComplete }}>{content}</PresenceContext.Provider> : null
}

export const usePresence = () => useContext(PresenceContext)
