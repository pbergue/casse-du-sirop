'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { EtatJoueur } from '@/lib/jeu'
import { DUREE_APERCU, bilan, type Verification } from '@/lib/regles'
import { useEtat } from '@/lib/useEtat'

const ONGLETS = ['Enquête', 'Suspects', 'Missions', 'Accuser'] as const
type Agir = (corps: Record<string, unknown>) => Promise<boolean>
type Notes = Record<number, number[]>
type Props = { e: EtatJoueur; agir: Agir; occupe: boolean }
type PropsNotes = Props & { token: string; notes: Notes; noter: (position: number, numero: number) => void }

export default function Joueur({ token, initial }: { token: string; initial: EtatJoueur }) {
  const { etat, message, horsLigne, occupe, agir } = useEtat<EtatJoueur>(`/api/joueur/${token}`, initial)
  const [onglet, setOnglet] = useState<(typeof ONGLETS)[number]>('Enquête')
  const e = etat!
  const p = { e, agir, occupe }

  const cle = `notes-${token}`
  const [notes, setNotes] = useState<Notes>({})
  useEffect(() => {
    try { setNotes(JSON.parse(localStorage.getItem(cle) ?? '{}')) } catch { /* stockage indisponible */ }
  }, [cle])
  // Nouvelle partie : les notes de la précédente n'ont plus de sens.
  useEffect(() => {
    if (e.etape >= 0) return
    setNotes({})
    try { localStorage.removeItem(cle) } catch { /* stockage indisponible */ }
  }, [e.etape, cle])
  const noter = (position: number, numero: number) => {
    const l = notes[position] ?? []
    const n = { ...notes, [position]: l.includes(numero) ? l.filter(x => x !== numero) : [...l, numero] }
    setNotes(n)
    try { localStorage.setItem(cle, JSON.stringify(n)) } catch { /* stockage indisponible */ }
  }

  return (
    <div className="appli" data-equipe={e.moi.equipe}>
      <header className="bandeau">
        <p className="titre">Le Casse du sirop d’érable</p>
        <p>{e.moi.prenom}, équipe des {e.moi.equipe}</p>
        <Coulure niveau={e.indices.length / 9} />
      </header>
      <main>
        {horsLigne && <p className="alerte" role="status">Pas de réseau. Les informations affichées peuvent dater.</p>}
        {message && <p className="alerte" role="alert">{message}</p>}
        {onglet === 'Enquête' && (e.fin
          ? <><Fin fin={e.fin} dernier={e.indices.find(i => i.position === 9)?.texte} /><Tableau token={token} /></>
          : <Enquete {...p} token={token} notes={notes} noter={noter} />)}
        {onglet === 'Suspects' && <Suspects e={e} notes={notes} />}
        {onglet === 'Missions' && <Missions {...p} />}
        {onglet === 'Accuser' && <Accuser {...p} />}
      </main>
      <nav className="onglets" aria-label="Sections">
        {ONGLETS.map(o => (
          <button key={o} aria-current={o === onglet ? 'page' : undefined} onClick={() => { setOnglet(o); scrollTo(0, 0) }}>{o}</button>
        ))}
      </nav>
    </div>
  )
}

/** Le sirop coule un peu plus bas à chaque indice. */
function Coulure({ niveau }: { niveau: number }) {
  return (
    <svg className="coulure" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true" style={{ height: 14 + niveau * 40 }}>
      <path d="M0 0H400V16C388 16 390 34 380 34S372 14 356 14 346 58 332 58 322 20 304 20 292 30 280 30 270 12 250 12 238 46 224 46 212 18 196 18 184 26 172 26 164 10 142 10 134 52 118 52 108 16 90 16 78 38 66 38 58 12 40 12 30 24 18 24 12 16 0 16Z" />
    </svg>
  )
}

function Enquete({ e, agir, occupe, token, notes, noter }: PropsNotes) {
  const [apercu, setApercu] = useState<number | null>(null)
  const [ouvert, setOuvert] = useState<number | null>(null)
  const fermer = useCallback(() => { setOuvert(apercu); setApercu(null) }, [apercu])
  const regarde = e.indices.find(i => i.position === apercu)
  // Indice retiré par l'arbitre pendant l'aperçu : il ne doit pas se rouvrir tout seul au prochain envoi.
  useEffect(() => { if (apercu !== null && !regarde) setApercu(null) }, [apercu, regarde])
  if (e.etape < 0) return (
    <section>
      <h1>Rien à signaler, pour l’instant</h1>
      <p>Tu es bien connecté. Garde cette page dans tes favoris : elle se mettra à jour toute seule quand l’enquête s’ouvrira.</p>
    </section>
  )
  return (
    <>
      <Role e={e} agir={agir} occupe={occupe} />
      <section>
        <h1>{e.indices.length} {e.indices.length > 1 ? 'indices' : 'indice'} sur 9</h1>
        <p>{e.etape >= 6 ? 'Le 9e indice ne sortira qu’avec le verdict. ' : ''}Attention : le voleur peut rendre faux un seul indice, et personne ne sait lequel.</p>
        <ol className="indices">
          {e.indices.map(i => (
            <li key={i.position} value={i.position} data-reserve={i.reserve || undefined}>
              <span className="num">{i.position}</span>
              <div>
                <p>{i.texte}</p>
                {i.precision && <small>{i.precision}</small>}
                {i.reserve && <small className="reserve">Réservé à ton équipe pour le moment.</small>}
                {i.verifie && <small className={i.verifie}>Vérifié par l’inspecteur : cet indice est {i.verifie}.</small>}
                {i.apercu === 'disponible' && !e.tableauOuvert && (
                  <button className="principal" onClick={() => setApercu(i.position)}>Regarder le tableau {DUREE_APERCU} secondes</button>
                )}
                {i.apercu === 'vu' && !e.tableauOuvert && <small>Tableau déjà regardé pour cet indice.</small>}
                <details open={ouvert === i.position} onToggle={ev => {
                  const o = ev.currentTarget.open
                  setOuvert(v => (o ? i.position : v === i.position ? null : v))
                }}>
                  <summary>Qui ne correspond pas ? {notes[i.position]?.length ? `${notes[i.position].length} noté${notes[i.position].length > 1 ? 's' : ''}` : ''}</summary>
                  <div className="noms">
                    {e.suspects.map(s => (
                      <button key={s.numero} aria-pressed={notes[i.position]?.includes(s.numero) ?? false} onClick={() => noter(i.position, s.numero)}>{s.prenom}</button>
                    ))}
                  </div>
                </details>
              </div>
            </li>
          ))}
        </ol>
      </section>
      {regarde && <Apercu token={token} position={regarde.position} texte={regarde.texte} agir={agir} fermer={fermer} />}
      {e.prochaine && (
        <section className="suite">
          <h2>La suite</h2>
          <p>{e.prochaine}</p>
        </section>
      )}
      <section>
        <h2>Déjà passé</h2>
        <ol className="passe">
          {e.passees.map(s => (
            <li key={s.nom}>
              <span>{s.nom}</span>
              {s.gagnant && <span>Victoire des {s.gagnant}{s.enAttente && <small>Indices à venir</small>}</span>}
            </li>
          ))}
        </ol>
      </section>
      {e.tableauOuvert && <Tableau token={token} />}
    </>
  )
}

const PAYSAGE = '(orientation: landscape)'

/** Visible en permanence à partir du procès, comme l'affiche A3. */
function Tableau({ token }: { token: string }) {
  const url = `/api/joueur/${token}/image`
  return (
    <a className="tableau" href={url} target="_blank" rel="noreferrer">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} width={2000} height={1414} alt="Le tableau du réveillon, avec les 18 suspects autour de la table" />
      <span>Ouvrir le tableau en grand<span className="portrait-seul">, puis tourne ton téléphone</span></span>
    </a>
  )
}

/**
 * Le compte à rebours ne démarre qu'une fois l'image chargée et le téléphone en paysage. L'aperçu n'est consommé qu'à ce moment-là.
 * Si la rotation est verrouillée, l'image s'affiche couchée : il suffit de tourner le téléphone.
 */
function Apercu({ token, position, texte, agir, fermer }: { token: string; position: number; texte: string; agir: Agir; fermer: () => void }) {
  const [image, setImage] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [reste, setReste] = useState(DUREE_APERCU)
  const [pret, setPret] = useState(() => matchMedia(PAYSAGE).matches)
  const boite = useRef<HTMLDialogElement>(null)

  useEffect(() => { boite.current?.showModal() }, [])
  useEffect(() => {
    const m = matchMedia(PAYSAGE)
    const tourne = () => { if (m.matches) setPret(true) }
    tourne()
    m.addEventListener('change', tourne)
    return () => m.removeEventListener('change', tourne)
  }, [])
  useEffect(() => {
    let url = '', actif = true
    fetch(`/api/joueur/${token}/image?indice=${position}`, { cache: 'no-store' })
      .then(async r => {
        if (!r.ok) throw new Error((await r.json()).erreur)
        url = URL.createObjectURL(await r.blob())
        const i = new Image(); i.src = url; await i.decode()
        if (actif) setImage(url)
      })
      .catch(x => { if (actif) setErreur(x instanceof TypeError ? 'Pas de réseau. Ton aperçu est conservé.' : x.message) })
    return () => { actif = false; if (url) URL.revokeObjectURL(url) }
  }, [token, position])
  useEffect(() => {
    if (!image || !pret) return
    void agir({ action: 'apercu', position })
    const fin = Date.now() + DUREE_APERCU * 1000
    const t = setInterval(() => {
      const r = Math.ceil((fin - Date.now()) / 1000)
      if (r <= 0) fermer(); else setReste(r)
    }, 200)
    return () => clearInterval(t)
  }, [image, pret, position, agir, fermer])

  return (
    <dialog ref={boite} className="apercu" onClose={fermer}>
      {erreur ? <><p>{erreur}</p><button className="principal" onClick={fermer}>Fermer</button></>
        : !pret ? (
          <>
            <svg className="tourner" viewBox="0 0 60 100" aria-hidden="true"><rect x="4" y="4" width="52" height="92" rx="9" /><path d="M24 86H36" /></svg>
            <h2>Tourne ton téléphone</h2>
            <p>Le tableau se regarde en paysage. Les {DUREE_APERCU} secondes démarrent dès que tu l’as tourné.</p>
            <button className="principal" onClick={() => setPret(true)}>Mon écran ne tourne pas</button>
            <button className="discret" onClick={fermer}>Plus tard</button>
          </>
        ) : image ? (
          <div className="scene">
            <p>{texte}</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} alt="Les 18 suspects à table" />
            <p className="compte" aria-live="off">{reste}</p>
          </div>
        ) : <p>Le tableau arrive…</p>}
    </dialog>
  )
}

function Role({ e, agir, occupe }: Props) {
  const [visible, setVisible] = useState(false)
  // Le rôle se cache seul : un téléphone oublié sur la table ne doit trahir personne.
  useEffect(() => {
    if (!visible) return
    const t = setTimeout(() => setVisible(false), 60_000)
    return () => clearTimeout(t)
  }, [visible])

  return (
    <section className="role">
      <button className="discret" aria-expanded={visible} onClick={() => setVisible(v => !v)}>
        {visible ? 'Cacher mon rôle' : 'Voir mon rôle secret'}
      </button>
      {visible && e.role === 'enqueteur' && <p><strong>Tu n’as rien à te reprocher.</strong> Trouve le voleur, il est à table avec toi.</p>}
      {visible && e.role === 'complice' && <p><strong>Tu es complice.</strong> Le voleur est {e.partenaire}. Brouille les pistes : s’il s’échappe, vous gagnez 5 points chacun.</p>}
      {visible && e.role === 'voleur' && (
        <>
          <p><strong>C’est toi qui as volé le sirop.</strong> Ton complice est {e.partenaire}. Si le procès désigne quelqu’un d’autre, vous gagnez 5 points chacun.</p>
          <Sabotage e={e} agir={agir} occupe={occupe} />
        </>
      )}
    </section>
  )
}

function Sabotage({ e, agir, occupe }: Props) {
  const [choix, setChoix] = useState<number | null>(null)
  const s = e.sabotage!
  if (s.choisi) return <p>Tu as faussé l’indice {s.choisi}.</p>
  if (!s.possibles.length) return <p>Il est trop tard pour fausser un indice.</p>
  const p = s.possibles.find(x => x.position === choix)
  return (
    <fieldset>
      <legend>Fausser un indice, une seule fois</legend>
      {s.possibles.map(x => (
        <label key={x.position}>
          <input type="radio" name="faux" checked={choix === x.position} onChange={() => setChoix(x.position)} />
          Indice {x.position} : {x.nom.toLowerCase()}
        </label>
      ))}
      {p && <p>Tout le monde lira : « {p.texte} »</p>}
      <button className="principal" disabled={!p || occupe} onClick={() => agir({ action: 'fausser', position: choix })}>Fausser cet indice</button>
    </fieldset>
  )
}

const RELEVES = [['bottes_boueuses', 'Bottes boueuses'], ['doigts_collants', 'Doigts collants'], ['cle_cabane', 'Clé de la cabane']] as const

function Suspects({ e, notes }: { e: EtatJoueur; notes: Notes }) {
  const v = e.indices.find(i => i.verifie)
  const verif: Verification = v ? { position: v.position, resultat: v.verifie! } : null
  // Un indice retiré par l'arbitre ne doit plus compter.
  const connus = Object.fromEntries(Object.entries(notes).filter(([p]) => e.indices.some(i => i.position === +p)))
  const liste = e.suspects.map(s => ({ ...s, ...bilan(s.numero, connus, verif) }))
    .sort((a, b) => Number(a.innocent) - Number(b.innocent) || a.contre.length - b.contre.length)
  return (
    <section>
      <h1>{liste.filter(s => !s.innocent).length} suspects en lice</h1>
      <p>Calculé d’après tes notes, sous chaque indice. Deux contradictions innocentent quelqu’un. Une seule ne suffit pas : l’indice est peut-être faux.</p>
      <p>Les portraits ne datent pas du vol : pour les tenues et les bouches, seul le tableau compte.</p>
      <ul className="suspects">
        {liste.map(s => (
          <li key={s.numero} data-ecarte={s.innocent || undefined}>
            <div className="entete">
              <Portrait n={s.numero} />
              <div><h2>{s.prenom}</h2><p>{s.femme ? 'Femme' : 'Homme'}</p>{s.innocent && <p className="statut">Hors de cause</p>}</div>
            </div>
            {!s.innocent && (
              <>
                <div className="partie"><h3>Alibi</h3><p>{s.alibi}</p></div>
                <div className="partie">
                  <h3>Relevés</h3>
                  <dl className="traits">
                    {RELEVES.map(([k, nom]) => <div key={k} data-oui={s[k] || undefined}><dt>{nom}</dt><dd>{s[k] ? 'Oui' : 'Non'}</dd></div>)}
                  </dl>
                </div>
              </>
            )}
            <div className="partie notes" data-contre={s.contre.length > 0 || undefined}>
              <h3>Tes notes</h3>
              <p>{s.contre.length ? `Contredit ${s.contre.length > 1 ? 'les indices' : 'l’indice'} ${s.contre.join(', ')}.` : 'Aucune contradiction notée.'}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Portrait neutre, sans la tenue du tableau. */
function Portrait({ n }: { n: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="portrait" src={`/portraits/${n}.webp`} width={360} height={360} alt="" loading="lazy" />
}

function Missions({ e, agir, occupe }: Props) {
  if (!e.missions.length) return <section><h1>Missions secrètes</h1><p>Tu en recevras deux au lancement de la partie.</p></section>
  return (
    <section>
      <h1>Missions secrètes</h1>
      <p>Chaque mission réussie rapporte 1 point. Ne te fais pas repérer.</p>
      <ul className="missions">
        {e.missions.map(m => (
          <li key={m.mission}>
            <label>
              <input type="checkbox" checked={m.reussie} disabled={occupe || !!e.fin}
                onChange={ev => agir({ action: 'mission', id: m.mission, reussie: ev.target.checked })} />
              <span>{m.texte}</span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  )
}

const pts = (n: number) => `${n} ${n > 1 ? 'points' : 'point'}`

function Accuser({ e, agir, occupe }: Props) {
  const a = e.accusation, v = e.vote
  const nom = (n: number | null) => e.suspects.find(s => s.numero === n)?.prenom
  const pari = a.suspect && <p>Ton accusation secrète vise {nom(a.suspect)} : +{pts(a.enjeu.gain)} si c’est juste, −{pts(a.enjeu.perte)} si c’est faux. Elle est définitive.</p>

  if (v.ouvert) return (
    <section>
      <h1>{v.suspect ? `Tu votes contre ${nom(v.suspect)}` : 'Le procès : vote'}</h1>
      <p>Un vote juste rapporte 1 point, une erreur ne coûte rien. Tu peux changer d’avis jusqu’au verdict.</p>
      {pari}
      <Choix key="vote" e={e} actuel={v.suspect} occupe={occupe} verbe="Voter contre" fait="Vote enregistré" envoyer={n => agir({ action: 'voter', numero: n })} />
    </section>
  )
  if (!a.ouverte) return (
    <section>
      <h1>Accusation</h1>
      <p>{e.fin ? 'La partie est terminée.' : 'Les accusations ouvriront avec l’enquête.'}</p>
      {pari}
    </section>
  )
  if (a.suspect) return <section><h1>Tu as accusé {nom(a.suspect)}</h1>{pari}<p>Tu voteras aussi au procès, et tu pourras y choisir quelqu’un d’autre.</p></section>
  return (
    <section>
      <h1>Accusation secrète</h1>
      <p>Une seule, définitive et facultative. En ce moment : +{pts(a.enjeu.gain)} si tu as raison, −{pts(a.enjeu.perte)} si tu te trompes.</p>
      <p>Jusqu’à la fin du déjeuner : +3 ou −2. Ensuite, jusqu’au procès : +2 ou −1.</p>
      <Choix key="pari" e={e} actuel={null} occupe={occupe} verbe="Accuser" fait="" envoyer={n => {
        if (confirm(`Accuser ${nom(n)} ? Tu ne pourras plus changer : +${pts(a.enjeu.gain)} ou −${pts(a.enjeu.perte)}.`)) void agir({ action: 'accuser', numero: n })
      }} />
    </section>
  )
}

function Choix({ e, actuel, occupe, verbe, fait, envoyer }: {
  e: EtatJoueur; actuel: number | null; occupe: boolean; verbe: string; fait: string; envoyer: (n: number) => void
}) {
  const [choix, setChoix] = useState<number | null>(actuel)
  const nom = e.suspects.find(s => s.numero === choix)?.prenom
  return (
    <>
      <div className="grille" role="radiogroup" aria-label="Suspects">
        {e.suspects.filter(s => s.numero !== e.moi.numero).map(s => (
          <label key={s.numero}>
            <input type="radio" name="suspect" checked={choix === s.numero} onChange={() => setChoix(s.numero)} />
            <Portrait n={s.numero} /><span>{s.prenom}</span>
          </label>
        ))}
      </div>
      <button className="principal colle" disabled={!choix || choix === actuel || occupe} onClick={() => choix && envoyer(choix)}>
        {!choix ? 'Choisis un suspect' : choix === actuel ? fait : `${verbe} ${nom}`}
      </button>
    </>
  )
}

function Fin({ fin, dernier }: { fin: NonNullable<EtatJoueur['fin']>; dernier?: string }) {
  return (
    <>
      <section className="verdict">
        <Portrait n={fin.voleur.numero} />
        <h1>{fin.pris ? `C’était ${fin.voleur.prenom}, et le procès a vu juste` : `C’était ${fin.voleur.prenom}, et le procès s’est trompé`}</h1>
        <p>{fin.designes.length === 0 ? 'Personne n’a voté.'
          : fin.designes.length === 1 ? `Le procès a désigné ${fin.designes[0]}, avec ${fin.voix} voix.`
          : `Égalité entre ${fin.designes.join(', ')}, avec ${fin.voix} voix chacun.`} Le complice était {fin.complice}. {fin.faux ? `L’indice ${fin.faux} était faux.` : 'Aucun indice n’a été faussé.'}</p>
        {dernier && <p>Le dernier indice, gardé jusqu’au verdict : {dernier}</p>}
      </section>
      <section>
        <h2>Classement</h2>
        <table>
          <thead><tr><th>Joueur</th><th>Points</th></tr></thead>
          <tbody>{fin.classement.map(j => <tr key={j.numero}><td>{j.prenom}</td><td>{j.points}</td></tr>)}</tbody>
        </table>
      </section>
    </>
  )
}
