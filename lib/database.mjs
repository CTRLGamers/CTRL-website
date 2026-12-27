import postgres from 'postgres'
import { readFile } from 'node:fs/promises'

export const localDemo = () =>
  process.env.NODE_ENV === 'development' &&
  !process.env.VERCEL &&
  process.env.CTRL_DEMO === '1'
export function client(url) {
  if (!url) throw Error('Missing DATABASE_URL')
  const remote = !['localhost', '127.0.0.1'].includes(new URL(url).hostname)
  return postgres(url, {
    max: 3,
    prepare: false,
    idle_timeout: 15,
    connect_timeout: 10,
    ssl: remote ? { rejectUnauthorized: true } : false,
    onnotice: () => {},
    debug: false,
  })
}
import { pgDatabase, embeddedDatabase } from './adapter.mjs'
export { embeddedDatabase }
export async function migration() {
  const dir = process.cwd() + '/supabase/migrations/'
  const schema = await readFile(dir + '20261225151734_ctrl_lounge.sql', 'utf8')
  const credit = await readFile(
    dir + '20261226154447_ctrl_pass_credit.sql',
    'utf8',
  )
  return schema + '\nBEGIN;\n' + credit + '\nCOMMIT;'
}
async function connect() {
  if (localDemo()) {
    const { PGlite } = await import('@electric-sql/pglite')
    const db = new PGlite()
    await db.exec(await migration())
    return embeddedDatabase(db)
  }
  return pgDatabase(
    client(process.env.DATABASE_URL || process.env.POSTGRES_URL),
  )
}
export async function runtime() {
  if (!localDemo() && process.env.CTRL_USE_DATABASE !== '1')
    return { remote: true }
  const DB = await (globalThis.__ctrlDb ??= connect())
  return localDemo()
    ? { DB }
    : {
        DB,
        CTRL_OWNER: process.env.CTRL_OWNER || 'ctrl.sarjapura@gmail.com',
        CTRL_ALERTS: process.env.CTRL_ALERTS,
        CTRL_FROM: process.env.CTRL_FROM,
        BREVO_API_KEY: process.env.BREVO_API_KEY,
        RESEND_API_KEY: process.env.RESEND_API_KEY,
      }
}
