// Règles pures, sans base ni réseau : c'est ce que couvrent les tests.
export type Attribut =
  | 'cote_gauche' | 'femme' | 'debout' | 'accessoire_cou' | 'couvre_chef' | 'bouche_ouverte'
  | 'bottes_boueuses' | 'doigts_collants' | 'cle_cabane'
export type Attributs = Record<Attribut, boolean>
export type Equipe = 'Castors' | 'Caribous' | 'Grizzlys'
export const EQUIPES: Equipe[] = ['Castors', 'Caribous', 'Grizzlys']

export const INDICES: Record<Attribut, { nom: string; oui: string; non: string; precision?: string }> = {
  cote_gauche: { nom: 'Côté de la table', oui: 'Le voleur est à gauche du tableau.', non: 'Le voleur est à droite du tableau.', precision: 'Vu de face, avec neuf personnes de chaque côté.' },
  femme: { nom: 'Femme ou homme', oui: 'Le voleur est une femme.', non: 'Le voleur est un homme.' },
  debout: { nom: 'Debout ou à table', oui: 'Le voleur est debout, au second rang.', non: 'Le voleur est à table, au premier rang.' },
  accessoire_cou: { nom: 'Accessoire au cou', oui: 'Le voleur porte un accessoire autour du cou.', non: "Le voleur n'a rien autour du cou.", precision: 'Écharpe, foulard, tour de cou, cravate, nœud papillon, collier ou médaille. Un col de vêtement ne compte pas.' },
  couvre_chef: { nom: 'Couvre-chef', oui: 'Le voleur porte un couvre-chef.', non: 'Le voleur ne porte pas de couvre-chef.', precision: 'Tuque, casque, chapeau ou chapka. Couronne, serre-tête, bandana, lunettes et cache-oreilles ne comptent pas.' },
  bouche_ouverte: { nom: 'Bouche', oui: 'Le voleur a la bouche ouverte.', non: 'Le voleur a la bouche fermée.', precision: 'Si on voit les dents, la bouche est ouverte.' },
  bottes_boueuses: { nom: 'Bottes', oui: 'Le voleur a des bottes boueuses.', non: 'Le voleur a des bottes propres.' },
  doigts_collants: { nom: 'Doigts', oui: 'Le voleur a les doigts collants.', non: 'Le voleur a les doigts propres.' },
  cle_cabane: { nom: 'Clé de la cabane', oui: 'Le voleur a la clé de la cabane.', non: "Le voleur n'a pas la clé de la cabane." },
}

/** Secondes d'affichage de la Cène à chaque aperçu. */
export const DUREE_APERCU = 10
/** Indices à vérifier sur la Cène. Femme ou homme n'y est pas : tout le monde se connaît. */
export const VISUELS: Attribut[] = ['cote_gauche', 'debout', 'accessoire_cou', 'couvre_chef', 'bouche_ouverte']

export type Etape = { nom: string; epreuve?: true; publics: number[]; prive?: number }
// jeu.etape = dernière étape terminée. -1 : partie pas encore lancée.
// Un indice privé est réservé à l'équipe gagnante, puis devient public à une étape suivante.
export const ETAPES: Etape[] = [
  { nom: "L'apéro du vol", publics: [1] },
  { nom: 'Le Trappeur', epreuve: true, publics: [2], prive: 3 },
  { nom: 'La Vigie', epreuve: true, publics: [3, 4], prive: 5 },
  { nom: 'Le déjeuner', publics: [5] },
  { nom: 'Le Slapshot', epreuve: true, publics: [6], prive: 7 },
  { nom: 'La Cache', epreuve: true, publics: [7], prive: 8 },
  { nom: 'Le goûter', publics: [8] },
  { nom: 'Le procès', publics: [] },
  { nom: 'Le verdict', publics: [9] },
]
export const DEJEUNER = 3
export const GOUTER = 6
export const PROCES = 7
export const VERDICT = 8
/** Le 9e indice n'arrive qu'avec le verdict : on vote avec un doute, et le fausser ne servirait à rien. */
export const DERNIER_FAUSSABLE = 8

export const indicesPublics = (etape: number) => ETAPES.slice(0, etape + 1).flatMap(e => e.publics)

/**
 * Sépare ce qui est joué de ce qui reste. Une épreuve gagnée est déjà passée, même si l'arbitre n'a pas encore envoyé ses indices.
 */
export function deroule(etape: number, gagnants: Record<string, Equipe>) {
  const enAttente = etape >= 0 && !!gagnants[etape + 1]
  const jouees = etape + 1 + (enAttente ? 1 : 0)
  return {
    passees: ETAPES.slice(0, jouees).map((e, i) => ({ nom: e.nom, gagnant: gagnants[i] ?? null, enAttente: i > etape })),
    prochaine: ETAPES[jouees]?.nom ?? null,
  }
}

/** Indices encore réservés à l'équipe qui a gagné l'épreuve `gagneA`. */
export const indicesPrives = (etape: number) => {
  const connus = indicesPublics(etape)
  return ETAPES.slice(0, etape + 1).flatMap((e, gagneA) => (e.prive && !connus.includes(e.prive) ? [{ position: e.prive, gagneA }] : []))
}

/** Un indice déjà lu par quelqu'un ne peut plus être faussé. */
export const premierIndiceCache = (etape: number) => Math.max(0, ...indicesPublics(etape), ...indicesPrives(etape).map(i => i.position)) + 1

export function valeurIndice(position: number, ordre: Attribut[], voleur: Attributs, faux: number | null) {
  const vrai = voleur[ordre[position - 1]]
  return position === faux ? !vrai : vrai
}

/** L'accusation secrète est un pari unique : plus elle est précoce, plus elle rapporte et plus elle coûte. */
export const enjeu = (etape: number) => (etape <= DEJEUNER ? { gain: 3, perte: 2 } : { gain: 2, perte: 1 })
export const POINT_VOTE = 1

/** Le voleur n'est pris que s'il est seul en tête des votes. Une égalité le laisse filer. */
export function verdict(votes: (number | null)[], voleur: number) {
  const voix = new Map<number, number>()
  for (const a of votes) if (a != null) voix.set(a, (voix.get(a) ?? 0) + 1)
  const max = Math.max(0, ...voix.values())
  const designes = [...voix].filter(([, n]) => n === max).map(([a]) => a).sort((a, b) => a - b)
  return { designes, voix: max, pris: designes.length === 1 && designes[0] === voleur }
}

export function points(j: { numero: number; accusation: number | null; accusationEtape: number | null; vote: number | null; missions: number },
  voleur: number, complice: number, pris: boolean) {
  // Pour le voleur et son complice, accuser et voter ne sert qu'à bluffer.
  if (j.numero === voleur || j.numero === complice) return j.missions + (pris ? 0 : 5)
  const e = enjeu(j.accusationEtape ?? 0)
  const pari = j.accusation == null ? 0 : j.accusation === voleur ? e.gain : -e.perte
  return j.missions + pari + (j.vote === voleur ? POINT_VOTE : 0)
}

export function melanger<T>(liste: T[], hasard: (max: number) => number) {
  const l = [...liste]
  for (let i = l.length - 1; i > 0; i--) {
    const j = hasard(i + 1);
    [l[i], l[j]] = [l[j], l[i]]
  }
  return l
}

export type Verification = { position: number; resultat: 'vrai' | 'faux' } | null
/**
 * Lit les notes d'un joueur : pour chaque indice, les suspects qui le contredisent.
 * Un seul indice peut être faux, donc deux contradictions innocentent.
 */
export function bilan(suspect: number, notes: Record<number, number[]>, verif: Verification) {
  const contre = Object.entries(notes).filter(([p, l]) =>
    // Indice reconnu faux : ce sont ceux qui lui correspondent qui sont innocents.
    verif?.resultat === 'faux' && verif.position === +p ? l.length > 0 && !l.includes(suspect) : l.includes(suspect)).map(([p]) => +p)
  const certain = verif?.resultat === 'faux' ? contre.length > 0 : contre.length > 1 || (!!verif && contre.includes(verif.position))
  return { contre, innocent: certain }
}
