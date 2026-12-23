import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { erreur, json } from '@/lib/http'
import { imageAutorisee } from '@/lib/jeu'

export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const position = Number(new URL(req.url).searchParams.get('indice')) || null
    const fichier = await imageAutorisee((await params).token, position)
    if (!fichier) return json({ erreur: 'Tu as déjà regardé le tableau pour cet indice.' }, 403)
    return new Response(await readFile(join(process.cwd(), 'prive', fichier)), {
      headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'no-store' },
    })
  } catch (e) { return erreur(e) }
}
