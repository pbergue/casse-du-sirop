import { notFound } from 'next/navigation'
import { etatJoueur } from '@/lib/jeu'
import Joueur from './Joueur'

export const dynamic = 'force-dynamic'

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const etat = await etatJoueur(token)
  if (!etat) notFound()
  return <Joueur token={token} initial={etat} />
}
