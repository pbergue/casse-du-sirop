import { agirJoueur, etatJoueur } from '@/lib/jeu'
import { erreur, json, lireCorps } from '@/lib/http'

type Ctx = { params: Promise<{ token: string }> }

async function etat(token: string) {
  const e = await etatJoueur(token)
  return e ? json(e) : json({ erreur: 'Joueur inconnu.' }, 404)
}
export async function GET(_: Request, { params }: Ctx) {
  try { return await etat((await params).token) } catch (e) { return erreur(e) }
}
export async function POST(req: Request, { params }: Ctx) {
  try {
    const { token } = await params
    await agirJoueur(token, await lireCorps(req))
    return await etat(token)
  } catch (e) { return erreur(e) }
}
