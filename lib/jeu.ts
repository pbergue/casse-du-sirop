import 'server-only'
import { randomInt } from 'node:crypto'
import { db } from './db'
import missions from '@/data/missions.json'
import {
  DERNIER_FAUSSABLE, ETAPES, VISUELS, EQUIPES, GOUTER, INDICES, PROCES, VERDICT, deroule, enjeu, indicesPrives, indicesPublics, melanger, points,
  premierIndiceCache, valeurIndice, verdict, type Attribut, type Attributs, type Equipe,
} from './regles'

type Jeu = {
  etape: number; gagnants: Record<string, Equipe>; ordre: Attribut[]; verification: number | null
  voleur: number | null; complice: number | null; faux: number | null
}
type Joueur = {
  numero: number; prenom: string; equipe: Equipe; conjoint: string; alibi: string
  attributs: Attributs; accusation: number | null; accusation_etape: number | null; vote: number | null
}
export class Refus extends Error {}

/** Tout ce qu'un joueur a le droit de voir, et rien d'autre. */
export async function etatJoueur(token: string) {
  const sql = db()
  const [[moi], [jeu], joueurs] = await Promise.all([
    sql<{ numero: number }[]>`select numero from joueurs where token = ${token}`,
    sql<Jeu[]>`select etape, gagnants, ordre, verification, voleur, complice, faux from jeu where id = 1`,
    sql<Joueur[]>`select numero, prenom, equipe, conjoint, alibi, attributs, accusation, accusation_etape, vote from joueurs order by numero`,
  ])
  if (!moi || !jeu) return null
  const vus = (await sql<{ position: number }[]>`select position from apercus where joueur = ${moi.numero}`).map(v => v.position)
  const mesMissions = await sql<{ mission: number; texte: string; reussie: boolean }[]>`
    select mission, texte, reussie from missions_joueurs where joueur = ${moi.numero} order by mission`

  const par = (n: number) => joueurs.find(j => j.numero === n)!
  const j = par(moi.numero)
  const { etape } = jeu
  const lance = etape >= 0 && jeu.voleur != null && jeu.complice != null
  const voleur = lance ? par(jeu.voleur!) : null

  const indice = (position: number, reserve: boolean) => {
    const attribut = jeu.ordre[position - 1]
    const valeur = valeurIndice(position, jeu.ordre, voleur!.attributs, jeu.faux)
    return {
      position, attribut, valeur, reserve,
      texte: INDICES[attribut][valeur ? 'oui' : 'non'], precision: INDICES[attribut].precision ?? null,
      apercu: !VISUELS.includes(attribut) ? null : vus.includes(position) ? 'vu' as const : 'disponible' as const,
      verifie: jeu.verification === position ? (jeu.faux === position ? 'faux' as const : 'vrai' as const) : null,
    }
  }
  const indices = lance ? indicesPublics(etape).map(p => indice(p, false)) : []
  if (lance) for (const p of indicesPrives(etape)) if (jeu.gagnants[p.gagneA] === j.equipe) indices.push(indice(p.position, true))

  const role = !lance ? null : j.numero === jeu.voleur ? 'voleur' as const : j.numero === jeu.complice ? 'complice' as const : 'enqueteur' as const
  const premier = premierIndiceCache(etape)

  return {
    etape,
    ...deroule(etape, jeu.gagnants),
    moi: { numero: j.numero, prenom: j.prenom, equipe: j.equipe },
    role,
    partenaire: role === 'voleur' ? par(jeu.complice!).prenom : role === 'complice' ? voleur!.prenom : null,
    sabotage: role !== 'voleur' ? null : {
      choisi: jeu.faux,
      possibles: jeu.faux || etape >= PROCES ? [] : jeu.ordre.map((a, i) => ({ position: i + 1, nom: INDICES[a].nom }))
        .filter(i => i.position >= premier && i.position <= DERNIER_FAUSSABLE)
        .map(i => ({ ...i, texte: INDICES[jeu.ordre[i.position - 1]][voleur!.attributs[jeu.ordre[i.position - 1]] ? 'non' : 'oui'] })),
    },
    indices,
    // Les traits à retrouver sur la Cène ne sont jamais envoyés au téléphone.
    suspects: joueurs.map(({ numero, prenom, equipe, alibi, attributs: a }) => ({
      numero, prenom, equipe, alibi, femme: a.femme,
      bottes_boueuses: a.bottes_boueuses, doigts_collants: a.doigts_collants, cle_cabane: a.cle_cabane,
    })),
    tableauOuvert: lance && etape >= PROCES,
    missions: lance ? mesMissions : [],
    accusation: {
      suspect: j.accusation, ouverte: lance && etape < PROCES,
      enjeu: enjeu(j.accusation_etape ?? etape),
    },
    vote: {
      suspect: j.vote, ouvert: lance && etape === PROCES,
    },
    fin: lance && etape >= VERDICT ? await fin(jeu, joueurs) : null,
  }
}
export type EtatJoueur = NonNullable<Awaited<ReturnType<typeof etatJoueur>>>

async function fin(jeu: Jeu, joueurs: Joueur[]) {
  const reussies = await db()<{ joueur: number; n: number }[]>`
    select joueur, count(*)::int as n from missions_joueurs where reussie group by joueur`
  const nom = (n: number) => joueurs.find(j => j.numero === n)!.prenom
  const v = verdict(joueurs.map(j => j.vote), jeu.voleur!)
  return {
    voleur: { numero: jeu.voleur!, prenom: nom(jeu.voleur!) }, complice: nom(jeu.complice!), faux: jeu.faux,
    pris: v.pris, designes: v.designes.map(nom), voix: v.voix,
    classement: joueurs.map(j => ({
      numero: j.numero, prenom: j.prenom,
      points: points({ numero: j.numero, accusation: j.accusation, accusationEtape: j.accusation_etape, vote: j.vote,
        missions: reussies.find(r => r.joueur === j.numero)?.n ?? 0 }, jeu.voleur!, jeu.complice!, v.pris),
    })).sort((a, b) => b.points - a.points || a.numero - b.numero),
  }
}

/** Quelle image ce joueur peut-il voir maintenant ? null : aucune. */
export async function imageAutorisee(token: string, position: number | null) {
  const e = await etatJoueur(token)
  if (!e) return null
  if (e.tableauOuvert) return 'cene.webp' as const
  return e.indices.some(i => i.position === position && i.apercu === 'disponible') ? 'table.webp' as const : null
}

export async function agirJoueur(token: string, corps: Record<string, unknown>) {
  await db().begin(async sql => {
    // Le verrou évite qu'une action se glisse pendant un changement d'étape.
    const [jeu] = await sql<Jeu[]>`select * from jeu where id = 1 for update`
    const [moi] = await sql<Joueur[]>`select * from joueurs where token = ${token}`
    if (!moi) throw new Refus('Joueur inconnu.')
    if (jeu.etape < 0) throw new Refus("La partie n'a pas commencé.")
    if (jeu.etape >= VERDICT) throw new Refus('La partie est terminée.')

    if (corps.action === 'accuser') {
      const n = entier(corps.numero, 1, 18)
      if (n === moi.numero) throw new Refus("Tu ne peux pas t'accuser.")
      if (jeu.etape >= PROCES) throw new Refus('Les accusations secrètes sont closes. Vote au procès.')
      if (moi.accusation) throw new Refus('Tu as déjà fait ton accusation secrète.')
      await sql`update joueurs set accusation = ${n}, accusation_etape = ${jeu.etape} where numero = ${moi.numero}`
    } else if (corps.action === 'voter') {
      const n = entier(corps.numero, 1, 18)
      if (n === moi.numero) throw new Refus('Tu ne peux pas voter contre toi.')
      if (jeu.etape !== PROCES) throw new Refus('Le vote ouvre au procès.')
      await sql`update joueurs set vote = ${n} where numero = ${moi.numero}`
    } else if (corps.action === 'apercu') {
      await sql`insert into apercus (joueur, position) values (${moi.numero}, ${entier(corps.position, 1, 9)}) on conflict do nothing`
    } else if (corps.action === 'mission') {
      await sql`update missions_joueurs set reussie = ${corps.reussie === true}
        where joueur = ${moi.numero} and mission = ${entier(corps.id, 1, 999)}`
    } else if (corps.action === 'fausser') {
      const p = entier(corps.position, 1, 9)
      if (jeu.voleur !== moi.numero) throw new Refus('Action impossible.')
      if (jeu.faux) throw new Refus('Tu as déjà faussé un indice.')
      if (p > DERNIER_FAUSSABLE) throw new Refus('Cet indice ne sort qu’au verdict.')
      if (p < premierIndiceCache(jeu.etape)) throw new Refus('Cet indice est déjà connu.')
      await sql`update jeu set faux = ${p} where id = 1`
    } else throw new Refus('Action inconnue.')
  })
}

/** La vue de l'arbitre ne contient jamais voleur, complice ni faux : il joue aussi. */
export async function etatAdmin() {
  const sql = db()
  const [[jeu], [n], vus] = await Promise.all([
    sql<Pick<Jeu, 'etape' | 'gagnants' | 'verification'>[]>`select etape, gagnants, verification from jeu where id = 1`,
    sql<{ accusations: number; votes: number }[]>`select count(accusation)::int as accusations, count(vote)::int as votes from joueurs`,
    sql<{ position: number; numero: number; prenom: string }[]>`
      select a.position, j.numero, j.prenom from apercus a join joueurs j on j.numero = a.joueur order by a.position, j.numero`,
  ])
  if (!jeu) throw new Error('Base vide : lance npm run db:init')
  const envoyes = [...indicesPublics(jeu.etape), ...indicesPrives(jeu.etape).map(i => i.position)]
  return {
    ...jeu, accusations: n.accusations, votes: n.votes,
    etapes: ETAPES.map(({ nom, epreuve }) => ({ nom, epreuve: !!epreuve })), equipes: EQUIPES,
    verifiables: jeu.etape >= GOUTER && jeu.etape < VERDICT && !jeu.verification ? indicesPublics(jeu.etape) : [],
    // À partir du procès, le tableau est affiché en permanence : il n'y a plus rien à redonner.
    apercus: jeu.etape >= PROCES ? [] : vus.filter(v => envoyes.includes(v.position)),
  }
}
export type EtatAdmin = Awaited<ReturnType<typeof etatAdmin>>

export async function agirAdmin(corps: Record<string, unknown>) {
  await db().begin(async sql => {
    const [jeu] = await sql<Pick<Jeu, 'etape' | 'gagnants' | 'verification'>[]>`
      select etape, gagnants, verification from jeu where id = 1 for update`
    // Protège d'un double appui ou de deux écrans d'arbitre ouverts.
    if (corps.etape !== jeu.etape) throw new Refus("L'étape a déjà changé. L'écran vient d'être mis à jour.")

    const suivante = jeu.etape + 1
    if (corps.action === 'gagnant') {
      // Enregistre la victoire sans rien envoyer. Corrigeable tant que les indices ne sont pas partis.
      if (jeu.etape < 0 || !ETAPES[suivante]?.epreuve) throw new Refus('Aucune épreuve en cours.')
      if (!EQUIPES.includes(corps.gagnant as Equipe)) throw new Refus("Choisis l'équipe gagnante.")
      jeu.gagnants[suivante] = corps.gagnant as Equipe
      await sql`update jeu set gagnants = ${sql.json(jeu.gagnants)} where id = 1`
    } else if (corps.action === 'valider') {
      if (suivante > VERDICT) throw new Refus('La partie est terminée.')
      if (suivante === 0) await tirer(sql)
      if (ETAPES[suivante].epreuve && !jeu.gagnants[suivante]) throw new Refus("Valide d'abord l'équipe gagnante.")
      await sql`update jeu set etape = ${suivante} where id = 1`
    } else if (corps.action === 'annulerVictoire') {
      if (!jeu.gagnants[suivante]) throw new Refus('Il n’y a pas de victoire à annuler.')
      delete jeu.gagnants[suivante]
      await sql`update jeu set gagnants = ${sql.json(jeu.gagnants)} where id = 1`
    } else if (corps.action === 'revenir') {
      if (jeu.etape < 1) throw new Refus('Il n’y a pas d’étape à annuler.')
      if (jeu.gagnants[suivante]) throw new Refus('Annule d’abord la victoire en attente.')
      // La victoire reste enregistrée : l'arbitre peut la corriger, ou renvoyer les indices.
      await sql`update jeu set etape = ${jeu.etape - 1},
        verification = ${jeu.etape - 1 < GOUTER ? null : jeu.verification} where id = 1`
    } else if (corps.action === 'verifier') {
      const p = entier(corps.position, 1, 9)
      if (jeu.etape < GOUTER || jeu.verification || !indicesPublics(jeu.etape).includes(p)) throw new Refus('Vérification impossible.')
      await sql`update jeu set verification = ${p} where id = 1`
    } else if (corps.action === 'redonner') {
      const p = entier(corps.position, 1, 9)
      const n = corps.numero === null ? null : entier(corps.numero, 1, 18)
      await sql`delete from apercus where position = ${p} ${n === null ? sql`` : sql`and joueur = ${n}`}`
    } else if (corps.action === 'recommencer') {
      await sql`delete from missions_joueurs`
      await sql`delete from apercus`
      await sql`update joueurs set accusation = null, accusation_etape = null, vote = null`
      await sql`update jeu set etape = -1, gagnants = '{}', ordre = '[]', verification = null, voleur = null, complice = null, faux = null where id = 1`
    } else throw new Refus('Action inconnue.')
  })
}

async function tirer(sql: Parameters<Parameters<ReturnType<typeof db>['begin']>[1]>[0]) {
  const joueurs = await sql<{ numero: number; prenom: string; conjoint: string }[]>`select numero, prenom, conjoint from joueurs order by numero`
  if (joueurs.length !== 18) throw new Error('Il faut 18 joueurs : lance npm run db:init')
  const voleur = joueurs[randomInt(joueurs.length)]
  const candidats = joueurs.filter(j => j.numero !== voleur.numero && j.prenom !== voleur.conjoint)
  const complice = candidats[randomInt(candidats.length)]
  // Le premier indice est toujours le côté de la table : c'est le plus simple à montrer sur l'image.
  const autres = (Object.keys(INDICES) as Attribut[]).filter(a => a !== 'cote_gauche')
  const ordre: Attribut[] = ['cote_gauche', ...melanger(autres, randomInt)]
  await sql`update jeu set voleur = ${voleur.numero}, complice = ${complice.numero}, ordre = ${sql.json(ordre)}, faux = null where id = 1`

  // Chacun reçoit une mission générale et une mission visant quelqu'un d'autre que lui-même ou son conjoint.
  const generales = melanger(missions.filter(m => m.cible === null), randomInt)
  const ciblees = missions.filter(m => m.cible !== null)
  const interdit = (j: (typeof joueurs)[number], cible: number | null) =>
    cible === j.numero || joueurs.find(x => x.numero === cible)?.prenom === j.conjoint
  let visees = melanger(ciblees, randomInt)
  while (joueurs.some((j, i) => interdit(j, visees[i].cible))) visees = melanger(ciblees, randomInt)
  await sql`insert into missions_joueurs ${sql(joueurs.flatMap((j, i) =>
    [generales[i], visees[i]].map(m => ({ joueur: j.numero, mission: m.id, texte: m.texte }))))}`
}

export async function cartes() {
  return db()<{ numero: number; prenom: string; equipe: Equipe; token: string }[]>`
    select numero, prenom, equipe, token from joueurs order by numero`
}

function entier(v: unknown, min: number, max: number) {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) throw new Refus('Valeur invalide.')
  return v
}
