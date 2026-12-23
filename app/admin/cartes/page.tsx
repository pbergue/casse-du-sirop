import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import QRCode from 'qrcode'
import { estArbitre } from '@/lib/admin'
import { cartes } from '@/lib/jeu'

export const dynamic = 'force-dynamic'

export default async function Page() {
  if (!(await estArbitre())) redirect('/admin')
  const h = await headers()
  const hote = h.get('host') ?? ''
  const local = /^(localhost|127\.|\[::1\])/.test(hote)
  const base = (process.env.SITE_URL || `${local ? 'http' : 'https'}://${hote}`).replace(/\/$/, '')
  const liste = await Promise.all((await cartes()).map(async j => ({
    ...j, qr: await QRCode.toString(`${base}/j/${j.token}`, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }),
  })))
  return (
    <main className="cartes">
      <div className="ecran">
        <h1>Cartes à imprimer</h1>
        <p>Les QR codes ouvrent {base}. N’en scanne aucun autre que le tien après le lancement.</p>
        {/localhost|127\.0\.0\.1/.test(base) && <p className="alerte">Adresse locale : ces cartes ne marcheront pas sur les téléphones. Imprime depuis le site en ligne ou renseigne SITE_URL.</p>}
      </div>
      <div className="planche">
        {liste.map(j => (
          <article key={j.numero} data-equipe={j.equipe}>
            <div dangerouslySetInnerHTML={{ __html: j.qr }} />
            <div><h2>{j.prenom}</h2><p>Équipe des {j.equipe}</p><p>Le sirop a disparu. Scanne en privé pour découvrir ton rôle.</p></div>
          </article>
        ))}
      </div>
    </main>
  )
}
