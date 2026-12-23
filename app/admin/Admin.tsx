'use client'
import { useState } from 'react'
import type { EtatAdmin } from '@/lib/jeu'
import { useEtat } from '@/lib/useEtat'

export default function Admin({ initial }: { initial: EtatAdmin | null }) {
  const { etat, message, horsLigne, occupe, agir } = useEtat<EtatAdmin>('/api/admin', initial)
  const [cle, setCle] = useState('')
  const [gagnant, setGagnant] = useState<string | null>(null)
  const [verif, setVerif] = useState('')

  if (!etat) return (
    <main className="seul">
      <h1>Page de l’arbitre</h1>
      <form onSubmit={ev => { ev.preventDefault(); void agir({ action: 'connexion', cle }) }}>
        <label>Clé de l’arbitre<input type="password" value={cle} onChange={ev => setCle(ev.target.value)} autoComplete="current-password" /></label>
        <button className="principal" disabled={!cle || occupe}>Entrer</button>
      </form>
      {message && <p className="alerte" role="alert">{message}</p>}
    </main>
  )

  const suivante = etat.etapes[etat.etape + 1]
  const faire = async (corps: Record<string, unknown>) => { if (await agir({ ...corps, etape: etat.etape })) setGagnant(null) }

  return (
    <div className="appli">
      <header className="bandeau"><p className="titre">Page de l’arbitre</p><p>Les rôles et le faux indice n’apparaissent jamais ici.</p></header>
      <main>
        {horsLigne && <p className="alerte" role="status">Pas de réseau. L’écran peut dater.</p>}
        {message && <p className="alerte" role="alert">{message}</p>}
        <section>
          {suivante ? (
            <>
              <h1>{etat.etape < 0 ? 'Lancer la partie' : suivante.nom}</h1>
              <p>{etat.etape < 0 ? 'Tire les rôles et les missions au sort, puis révèle le premier indice.'
                : suivante.epreuve ? 'Valide une fois l’épreuve finie : les indices partent aussitôt.'
                : etat.etape === 7 ? 'Attends que les 18 votes soient arrivés. Clôt le vote et révèle le voleur à tout le monde.'
                : 'Valide au début de ce moment.'}</p>
              {suivante.epreuve && (
                <div className="choix" role="radiogroup" aria-label="Équipe gagnante">
                  {etat.equipes.map(q => (
                    <label key={q} data-equipe={q}><input type="radio" name="gagnant" checked={gagnant === q} onChange={() => setGagnant(q)} />{q}</label>
                  ))}
                </div>
              )}
              <button className="principal" disabled={occupe || (suivante.epreuve && !gagnant)} onClick={() => faire({ action: 'valider', gagnant })}>
                {etat.etape < 0 ? 'Lancer la partie' : etat.etape === 7 ? 'Révéler le verdict' : suivante.epreuve ? gagnant ? `Victoire des ${gagnant}` : 'Choisis l’équipe gagnante' : `Ouvrir : ${suivante.nom}`}
              </button>
            </>
          ) : <><h1>Partie terminée</h1><p>Le verdict est visible sur tous les téléphones.</p></>}
        </section>
        {etat.verifiables.length > 0 && (
          <section>
            <h2>L’inspecteur vérifie un indice</h2>
            <p>Une seule fois. Le résultat s’affiche chez tous les joueurs.</p>
            <label>Indice à vérifier
              <select value={verif} onChange={ev => setVerif(ev.target.value)}>
                <option value="">Choisir</option>{etat.verifiables.map(p => <option key={p} value={p}>Indice {p}</option>)}
              </select>
            </label>
            <button className="principal" disabled={!verif || occupe} onClick={() => faire({ action: 'verifier', position: Number(verif) })}>Vérifier cet indice</button>
          </section>
        )}
        <section>
          <h2>Déroulé</h2>
          <p>Accusations secrètes : {etat.accusations} sur 18. Votes au procès : {etat.votes} sur 18.</p>
          <ol className="deroule">
            {etat.etapes.map((s, i) => (
              <li key={s.nom} data-fait={i <= etat.etape || undefined}>
                <span>{s.quand}</span><strong>{s.nom}</strong>{etat.gagnants[i] && <em>{etat.gagnants[i]}</em>}
              </li>
            ))}
          </ol>
        </section>
        <section className="outils">
          <h2>Outils</h2>
          <a className="discret" href="/admin/cartes">Imprimer les cartes à QR code</a>
          <button className="discret" disabled={etat.etape < 1 || occupe}
            onClick={() => confirm('Annuler la dernière étape ? Ses indices disparaîtront des téléphones, mais certains les ont peut-être déjà lus.') && faire({ action: 'revenir' })}>Annuler la dernière étape</button>
          <button className="discret danger" disabled={etat.etape < 0 || occupe}
            onClick={() => confirm('Recommencer à zéro ? Rôles, missions et accusations seront effacés. Les QR codes restent valables.') && faire({ action: 'recommencer' })}>Recommencer à zéro</button>
        </section>
      </main>
    </div>
  )
}
