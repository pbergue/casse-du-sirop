'use client'
import { useCallback, useEffect, useRef, useState } from 'react'

const INTERVALLE = 3_000

/** Rafraîchit l'état toutes les 3 secondes, seulement quand l'écran est visible. */
export function useEtat<T>(url: string, initial: T | null) {
  const [etat, setEtat] = useState<T | null>(initial)
  const [message, setMessage] = useState<string | null>(null)
  const [horsLigne, setHorsLigne] = useState(false)
  const [occupe, setOccupe] = useState(false)
  const version = useRef(0)
  const envoi = useRef(0)
  const recu = useRef(0)

  const lire = useCallback(async () => {
    const v = version.current, n = ++envoi.current
    try {
      const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(10_000) })
      if (!r.ok) { if (r.status >= 500) setHorsLigne(true); return }
      const donnees = await r.json()
      // Une réponse partie avant une action, ou doublée par une plus récente, ne doit pas ramener l'ancien état.
      if (v === version.current && n > recu.current) { recu.current = n; setEtat(donnees) }
      setHorsLigne(false)
    } catch { setHorsLigne(true) }
  }, [url])

  useEffect(() => {
    const siVisible = () => { if (document.visibilityState === 'visible') void lire() }
    const t = setInterval(siVisible, INTERVALLE)
    // Au retour sur la page ou du réseau, on n'attend pas le prochain passage.
    document.addEventListener('visibilitychange', siVisible)
    addEventListener('pageshow', siVisible)
    addEventListener('online', siVisible)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', siVisible)
      removeEventListener('pageshow', siVisible)
      removeEventListener('online', siVisible)
    }
  }, [lire])

  const agir = useCallback(async (corps: Record<string, unknown>) => {
    setOccupe(true); setMessage(null); version.current++
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) })
      const donnees = await r.json()
      version.current++ // Écarte aussi les lectures parties pendant l'action.
      if (r.ok) { setEtat(donnees); setHorsLigne(false); return true }
      setMessage(donnees.erreur); void lire()
    } catch { setMessage("Pas de réseau : l'action n'a peut-être pas été enregistrée. Vérifie, puis réessaie.") }
    finally { setOccupe(false) }
    return false
  }, [url, lire])

  return { etat, message, horsLigne, occupe, agir, lire }
}
