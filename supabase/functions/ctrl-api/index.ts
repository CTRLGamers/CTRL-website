import postgres from 'npm:postgres@3.4.11'
import { pgDatabase } from '../../../lib/adapter.mjs'
import { identify, linkLogin } from '../../../lib/accounts.mjs'
import { must, isOwner } from '../../../lib/core.mjs'
import { photos } from '../../../lib/catalog.mjs'
import {
  execute,
  json,
  failure,
  saveImage,
  limit,
} from '../../../lib/service.mjs'

const get = (k: string) => Deno.env.get(k)
const base = get('SUPABASE_URL')!
const DB = pgDatabase(
  postgres(get('SUPABASE_DB_URL')!, {
    prepare: false,
    max: 1,
    idle_timeout: 10,
    connect_timeout: 8,
    onnotice: () => {},
  }),
)
const env = {
  DB,
  CTRL_OWNER: get('CTRL_OWNER') || 'ctrl.sarjapura@gmail.com',
  CTRL_ALERTS: get('CTRL_ALERTS'),
  CTRL_FROM: get('CTRL_FROM'),
  RESEND_API_KEY: get('RESEND_API_KEY'),
}
async function userOf(token: string) {
  must(
    typeof token === 'string' && token.length > 10 && token.length < 12000,
    'Sign in again.',
    401,
  )
  const key =
    JSON.parse(get('SUPABASE_PUBLISHABLE_KEYS') || '{}').default ||
    get('SUPABASE_ANON_KEY')
  const r = await fetch(base + '/auth/v1/user', {
    headers: { apikey: key, Authorization: 'Bearer ' + token },
  })
  must(r.ok, 'Sign in again.', 401)
  return r.json()
}
async function upload(req: Request, slot: string, user: unknown) {
  must(isOwner(env, user), 'Owner access required.', 403)
  must(
    photos.includes(slot) && req.headers.get('content-type') === 'image/webp',
    'Use a WebP image.',
  )
  const body = new Uint8Array(await req.arrayBuffer())
  const is = (n: number, s: string) =>
    s.split('').every((v, i) => body[n + i] === v.charCodeAt(0))
  must(
    body.length < 4194304 &&
      body.length > 50 &&
      is(0, 'RIFF') &&
      is(8, 'WEBPVP8'),
    'Invalid photo.',
  )
  const path = 'ctrl-media/' + slot + '-' + crypto.randomUUID() + '.webp'
  const key =
    JSON.parse(get('SUPABASE_SECRET_KEYS') || '{}').default ||
    get('SUPABASE_SERVICE_ROLE_KEY')
  const headers: Record<string, string> = {
    apikey: key,
    'content-type': 'image/webp',
  }
  if (!key.startsWith('sb_')) headers.Authorization = 'Bearer ' + key
  const out = await fetch(base + '/storage/v1/object/' + path, {
    method: 'POST',
    headers,
    body,
  })
  must(out.ok, 'Could not store photo. Check the venue bucket.', 503)
  return saveImage(env, slot, base + '/storage/v1/object/public/' + path)
}

Deno.serve(async (req: Request) => {
  try {
    // Liveness must include a working database connection and the current schema.
    if (req.method === 'GET' && new URL(req.url).pathname.endsWith('/health')) {
      const ready = await DB.transaction((db) =>
        db.one(
          "select 1 as ok from schema_versions where id='002_pass_credit'",
        ),
      )
      return json({ ready: !!ready }, ready ? 200 : 503)
    }
    must(req.method === 'POST', 'Use POST.', 405)
    // Public operations may omit identity. No caller-supplied roles, email
    // addresses or metadata are used for staff access or wallet ownership.
    const token = req.headers.get('x-ctrl-access')
    const user = token ? await identify(DB, await userOf(token)) : null
    const slot = new URL(req.url).searchParams.get('image')
    if (slot) return json(await upload(req, slot, user))
    must(
      req.headers.get('content-type')?.startsWith('application/json') &&
        Number(req.headers.get('content-length')) <= 80000,
    )
    const body = await req.text()
    must(body.length <= 80000)
    const b = JSON.parse(body)
    must(b && typeof b.action === 'string')
    if (b.action === 'linkLogin') {
      must(user, 'Sign in first.', 401)
      await limit(env, user.authId, 'link', 12)
      return json(await linkLogin(DB, user, await userOf(b.secondToken)))
    }
    const ip =
      req.headers.get('cf-connecting-ip') ||
      req.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ||
      'gateway'
    return json(await execute(env, user, b, ip))
  } catch (e) {
    return failure(e)
  }
})
