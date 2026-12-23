import { estArbitre } from '@/lib/admin'
import { etatAdmin } from '@/lib/jeu'
import Admin from './Admin'

export const dynamic = 'force-dynamic'
export default async function Page() {
  return <Admin initial={(await estArbitre()) ? await etatAdmin() : null} />
}
