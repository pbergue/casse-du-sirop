import 'server-only'
import postgres from 'postgres'

const cache = globalThis as unknown as { sql?: postgres.Sql }

export function db() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL manque')
  // prepare: false est nécessaire avec les connexions « pooled ».
  return (cache.sql ??= postgres(process.env.DATABASE_URL, { prepare: false, max: 3, idle_timeout: 20 }))
}
