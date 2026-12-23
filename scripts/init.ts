// Crée les tables et les 18 joueurs. Relançable : les tokens (donc les QR codes) et la partie sont conservés.
import { readFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import postgres from 'postgres'

const lire = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL manque dans .env.local')

const sql = postgres(process.env.DATABASE_URL, { prepare: false, max: 1, onnotice: () => {} })
const { attributs, suspects } = JSON.parse(lire('data/suspects.json'))

await sql.unsafe(lire('db/schema.sql'))
await sql`insert into jeu (id) values (1) on conflict do nothing`
for (const s of suspects) {
  const a = Object.fromEntries(attributs.map((k: string) => [k, s[k]]))
  await sql`
    insert into joueurs (numero, prenom, equipe, conjoint, description, metier, alibi, attributs, token)
    values (${s.numero}, ${s.prenom}, ${s.equipe}, ${s.conjoint}, ${s.description}, ${s.metier}, ${s.alibi}, ${sql.json(a)}, ${randomBytes(12).toString('base64url')})
    on conflict (numero) do update set prenom = excluded.prenom, equipe = excluded.equipe,
      conjoint = excluded.conjoint, description = excluded.description, metier = excluded.metier, alibi = excluded.alibi, attributs = excluded.attributs`
}
console.log(`${suspects.length} joueurs prêts. Lance "npm run dev" puis ouvre /admin.`)
await sql.end()
