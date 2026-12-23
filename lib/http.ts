import 'server-only'
import { Refus } from './jeu'

export const json = (donnees: unknown, status = 200) =>
  Response.json(donnees, { status, headers: { 'Cache-Control': 'no-store' } })

export async function lireCorps(req: Request): Promise<Record<string, unknown>> {
  const c = await req.json().catch(() => null)
  return c && typeof c === 'object' && !Array.isArray(c) ? c : {}
}

export function erreur(e: unknown) {
  if (e instanceof Refus) return json({ erreur: e.message }, 409)
  console.error(e)
  return json({ erreur: 'Le serveur ne répond pas. Réessaie dans quelques secondes.' }, 500)
}
