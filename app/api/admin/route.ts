import { connecter, estArbitre } from '@/lib/admin'
import { agirAdmin, etatAdmin } from '@/lib/jeu'
import { erreur, json, lireCorps } from '@/lib/http'

export async function GET() {
  try {
    return (await estArbitre()) ? json(await etatAdmin()) : json({ erreur: 'Clé demandée.' }, 401)
  } catch (e) { return erreur(e) }
}
export async function POST(req: Request) {
  try {
    const corps = await lireCorps(req)
    if (corps.action === 'connexion') {
      if (await connecter(corps.cle)) return json(await etatAdmin())
      await new Promise(r => setTimeout(r, 800))
      return json({ erreur: 'Clé incorrecte.' }, 401)
    }
    if (!(await estArbitre())) return json({ erreur: 'Clé demandée.' }, 401)
    await agirAdmin(corps)
    return json(await etatAdmin())
  } catch (e) { return erreur(e) }
}
