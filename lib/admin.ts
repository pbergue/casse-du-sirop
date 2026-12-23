import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'

const NOM = 'arbitre'
const cle = () => {
  const k = process.env.ADMIN_KEY ?? ''
  if (k.length < 16) throw new Error('ADMIN_KEY doit contenir au moins 16 caractères')
  return k
}
const empreinte = (texte: string) => createHmac('sha256', cle()).update(texte).digest()

export async function estArbitre() {
  const c = Buffer.from((await cookies()).get(NOM)?.value ?? '', 'hex')
  const attendu = empreinte('session')
  return c.length === attendu.length && timingSafeEqual(c, attendu)
}

export async function connecter(essai: unknown) {
  if (typeof essai !== 'string' || !timingSafeEqual(empreinte(essai), empreinte(cle()))) return false
  ;(await cookies()).set(NOM, empreinte('session').toString('hex'), {
    httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', maxAge: 60 * 60 * 24 * 14, path: '/',
  })
  return true
}
