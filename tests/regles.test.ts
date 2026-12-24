import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ETAPES, INDICES, bilan, deroule, enjeu, indicesPrives, indicesPublics, points, premierIndiceCache, valeurIndice, verdict, type Attribut, type Attributs } from '../lib/regles.ts'

const { suspects } = JSON.parse(readFileSync(new URL('../data/suspects.json', import.meta.url), 'utf8')) as { suspects: (Attributs & { numero: number })[] }
const ordre = Object.keys(INDICES) as Attribut[]

test('avec les 9 indices, un seul suspect reste possible même si un indice est faux', () => {
  for (const voleur of suspects) for (const faux of [null, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    const possibles = suspects.filter(s =>
      ordre.filter((a, i) => s[a] !== valeurIndice(i + 1, ordre, voleur, faux)).length <= 1)
    assert.deepEqual(possibles.map(s => s.numero), [voleur.numero])
  }
})

test('chaque indice est publié une fois, et un indice privé finit par devenir public', () => {
  assert.deepEqual(indicesPublics(ETAPES.length - 1), [1, 2, 3, 4, 5, 6, 7, 8, 9])
  assert.deepEqual(ETAPES.map((_, i) => indicesPublics(i).length), [1, 2, 4, 5, 6, 7, 8, 8, 9])
})

test('une épreuve gagnée quitte la suite, même avant l’envoi de ses indices', () => {
  const noms = (etape: number, g: Parameters<typeof deroule>[1]) => {
    const d = deroule(etape, g)
    return [d.passees.map(p => p.nom), d.prochaine]
  }
  assert.deepEqual(noms(-1, {}), [[], "L'apéro du vol"])
  assert.deepEqual(noms(0, {}), [["L'apéro du vol"], 'Le Trappeur'])
  assert.deepEqual(noms(0, { 1: 'Castors' }), [["L'apéro du vol", 'Le Trappeur'], 'La Vigie'])
  assert.deepEqual(noms(1, { 1: 'Castors' }), [["L'apéro du vol", 'Le Trappeur'], 'La Vigie'])
  assert.deepEqual(deroule(0, { 1: 'Castors' }).passees[1], { nom: 'Le Trappeur', gagnant: 'Castors', enAttente: true })
  assert.equal(deroule(ETAPES.length - 1, {}).prochaine, null)
})

test('le voleur ne peut fausser que des indices que personne n’a lus', () => {
  ETAPES.forEach((_, i) => {
    const lus = [...indicesPublics(i), ...indicesPrives(i).map(p => p.position)]
    assert.ok(lus.every(p => p < premierIndiceCache(i)))
  })
  assert.deepEqual([0, 1, 5, 6].map(premierIndiceCache), [2, 4, 9, 9])
})

test('verdict et points', () => {
  assert.equal(verdict([3, 3, 5, null], 3).pris, true)
  assert.equal(verdict([3, 3, 5, 5], 3).pris, false)
  assert.equal(verdict([null, null], 3).pris, false)
  assert.deepEqual([0, 3, 4, 6].map(e => enjeu(e).gain), [3, 3, 2, 2])
  assert.deepEqual([0, 3, 4, 6].map(e => enjeu(e).perte), [2, 2, 1, 1])
  const j = { numero: 1, accusation: 3, accusationEtape: 2, vote: 3, missions: 2 }
  assert.equal(points(j, 3, 4, true), 6)
  assert.equal(points({ ...j, accusation: 5 }, 3, 4, true), 1)
  assert.equal(points({ ...j, accusation: 5, accusationEtape: 6, vote: 5, missions: 0 }, 3, 4, true), -1)
  assert.equal(points({ ...j, accusation: null, accusationEtape: null, vote: null }, 3, 4, true), 2)
  assert.equal(points({ ...j, numero: 3, accusation: 5 }, 3, 4, false), 7)
  assert.equal(points({ ...j, numero: 4, accusation: 5 }, 3, 4, true), 2)
})

test('bilan des notes : deux contradictions innocentent, la vérification renforce ou inverse', () => {
  const n = { 1: [7, 8], 2: [8], 3: [9] }
  assert.deepEqual([7, 8, 9, 10].map(s => bilan(s, n, null).innocent), [false, true, false, false])
  assert.equal(bilan(7, n, { position: 1, resultat: 'vrai' }).innocent, true)
  assert.deepEqual([7, 8, 9, 10].map(s => bilan(s, n, { position: 1, resultat: 'faux' }).innocent), [false, true, true, true])
  assert.equal(bilan(7, { 1: [] }, { position: 1, resultat: 'faux' }).innocent, false)
})
