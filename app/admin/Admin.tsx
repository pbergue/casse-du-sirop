'use client'
import { useState } from 'react'
import type { EtatAdmin } from '@/lib/jeu'
import { useEtat } from '@/lib/useEtat'

export default function Admin({ initial }: { initial: EtatAdmin | null }) {
  const { etat, message, horsLigne, occupe, agir } = useEtat<EtatAdmin>('/api/admin', initial)
  const [cle, setCle] = useState('')
  const [gagnant, setGagnant] = useState<string | null>(null)
  const [verif, setVerif] = useState('')
  const [revoir, setRevoir] = useState('')
  const [pour, setPour] = useState('')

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
  const enregistre = etat.gagnants[etat.etape + 1] ?? null
  const choisi = gagnant ?? enregistre
  const positions = [...new Set(etat.apercus.map(a => a.position))]
  const indiceRevoir = positions.includes(Number(revoir)) ? Number(revoir) : null
  const spectateurs = etat.apercus.filter(a => a.position === indiceRevoir)
  const joueurRevoir = spectateurs.find(a => a.numero === Number(pour)) ?? null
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
                : suivante.epreuve ? 'En deux temps : valide l’équipe gagnante, puis envoie les indices quand tu veux.'
                : etat.etape === 7 ? 'Attends que les 18 votes soient arrivés. Clôt le vote et révèle le voleur à tout le monde.'
                : 'Valide au début de ce moment.'}</p>
              {suivante.epreuve && (
                <>
                  <h2>1. L’équipe gagnante</h2>
                  <div className="choix" role="radiogroup" aria-label="Équipe gagnante">
                    {etat.equipes.map(q => (
                      <label key={q} data-equipe={q}><input type="radio" name="gagnant" checked={choisi === q} onChange={() => setGagnant(q)} />{q}</label>
                    ))}
                  </div>
                  <button className="principal" disabled={occupe || !choisi || choisi === enregistre} onClick={() => faire({ action: 'gagnant', gagnant: choisi })}>
                    {!choisi ? 'Choisis l’équipe gagnante' : choisi === enregistre ? `Victoire des ${enregistre} validée` : enregistre ? `Corriger : victoire des ${choisi}` : `Valider la victoire des ${choisi}`}
                  </button>
                  <h2>2. Les indices</h2>
                  <p>{!enregistre ? 'Disponible une fois la victoire validée.' : choisi !== enregistre ? 'Valide d’abord ta correction.' : 'Les joueurs voient la victoire, mais pas encore les indices.'}</p>
                </>
              )}
              <button className="principal" disabled={occupe || (suivante.epreuve && (!enregistre || choisi !== enregistre))} onClick={() => faire({ action: 'valider' })}>
                {etat.etape < 0 ? 'Lancer la partie' : etat.etape === 7 ? 'Révéler le verdict' : suivante.epreuve ? 'Envoyer les indices' : `Ouvrir : ${suivante.nom}`}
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
        {positions.length > 0 && (
          <section>
            <h2>Redonner les 10 secondes</h2>
            <p>Pour revoir le tableau sur un indice déjà regardé.</p>
            <label>Indice
              <select value={indiceRevoir ?? ''} onChange={ev => { setRevoir(ev.target.value); setPour('') }}>
                <option value="">Choisir</option>{positions.map(p => <option key={p} value={p}>Indice {p}</option>)}
              </select>
            </label>
            {indiceRevoir && (
              <label>Joueur
                <select value={joueurRevoir?.numero ?? ''} onChange={ev => setPour(ev.target.value)}>
                  <option value="">Tous ceux qui l’ont regardé ({spectateurs.length})</option>
                  {spectateurs.map(s => <option key={s.numero} value={s.numero}>{s.prenom}</option>)}
                </select>
              </label>
            )}
            <button className="principal" disabled={!indiceRevoir || occupe}
              onClick={() => { void faire({ action: 'redonner', position: indiceRevoir, numero: joueurRevoir?.numero ?? null }); setPour('') }}>
              {!indiceRevoir ? 'Choisis un indice' : `Redonner l’indice ${indiceRevoir} à ${joueurRevoir ? joueurRevoir.prenom : 'tous'}`}
            </button>
          </section>
        )}
        <section>
          <h2>Déroulé</h2>
          <p>Accusations secrètes : {etat.accusations} sur 18. Votes au procès : {etat.votes} sur 18.</p>
          <ol className="deroule">
            {etat.etapes.map((s, i) => (
              <li key={s.nom} data-fait={i <= etat.etape || undefined}>
                <strong>{s.nom}</strong>{etat.gagnants[i] && <em>{etat.gagnants[i]}</em>}
              </li>
            ))}
          </ol>
        </section>
        <section className="outils">
          <h2>Outils</h2>
          <a className="discret" href="/admin/cartes">Imprimer les cartes à QR code</a>
          {enregistre ? (
            <button className="discret" disabled={occupe}
              onClick={() => confirm(`Annuler la victoire des ${enregistre} ? Aucun indice n’est encore parti.`) && faire({ action: 'annulerVictoire' })}>Annuler la victoire des {enregistre}</button>
          ) : (
            <button className="discret" disabled={etat.etape < 1 || occupe}
              onClick={() => confirm('Annuler la dernière étape ? Ses indices disparaîtront des téléphones, mais certains les ont peut-être déjà lus.') && faire({ action: 'revenir' })}>Annuler la dernière étape</button>
          )}
          <button className="discret danger" disabled={etat.etape < 0 || occupe}
            onClick={() => confirm('Recommencer à zéro ? Rôles, missions et accusations seront effacés. Les QR codes restent valables.') && faire({ action: 'recommencer' })}>Recommencer à zéro</button>
        </section>
      </main>
    </div>
  )
}
