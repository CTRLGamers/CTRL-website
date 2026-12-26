import { createHash } from 'node:crypto'
import { Issue, must, settings, isOwner, action } from './core.mjs'
export const json = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: { 'cache-control': 'private, no-store' },
  })
export async function limit(env, id, bucket, max) {
  const hour = Math.floor(Date.now() / 3600000)
  const key =
    hour + '-' + bucket + '-' + createHash('sha256').update(id).digest('hex')
  const count = await env.DB.transaction(async (db) => {
    const row = await db.one(
      'INSERT INTO limits(key,count) VALUES(?,1) ON CONFLICT(key) DO UPDATE SET count=limits.count+1 RETURNING count',
      key,
    )
    if (row.count === 1)
      await db.all('DELETE FROM limits WHERE key<?', String(hour - 24) + '-')
    return row.count
  })
  must(count <= max, 'Too many attempts. Please try again later.', 429)
}
export function failure(e) {
  if (e instanceof Issue) return json({ error: e.message }, e.status)
  if (e instanceof SyntaxError) return json({ error: 'Invalid input.' }, 400)
  if (e.code === '23505') {
    const key = e.constraint_name || e.constraint || ''
    return json(
      {
        error: key.includes('signups')
          ? 'Already registered for this list.'
          : key.includes('member') || key.includes('linked')
            ? 'A membership already exists. Sign in with the original method to link your other contact.'
            : key.includes('occupancy')
              ? 'That slot was just taken. Choose another time.'
              : key.includes('payments')
                ? 'Receipt number already used.'
                : key.includes('versions')
                  ? 'Already submitted today.'
                  : 'Already processed. Refresh the page.',
      },
      409,
    )
  }
  console.error('CTRL service exception', e.code || e.name)
  return json(
    { error: 'Service unavailable. Please refresh or contact CTRL for help.' },
    503,
  )
}
// Only these public settings and the caller's own role are used to render pages.
export async function bootstrap(env, user) {
  const { cfg, staff } = await settings(env)
  const owner = isOwner(env, user)
  const bookingContact = user?.userId
    ? await env.DB.transaction((db) =>
        db.one('select name,phone,email from members where uid=?', user.userId),
      )
    : undefined
  return {
    cfg,
    bookingContact,
    mailReady: !!(env.RESEND_API_KEY && env.CTRL_FROM),
    owner,
    admin: owner || !!(user?.email && staff.includes(user.email)),
    signed: !!user,
    email: user?.email || '',
    phone: user?.phone || '',
  }
}
export async function execute(env, user, b, ip) {
  if (b.action === 'bootstrap') return bootstrap(env, user)
  if (['book', 'signup', 'claim', 'optout', 'profile'].includes(b.action)) {
    await limit(env, user?.authId || ip, 'write', user ? 180 : 60)
    if (!user && b.action === 'book')
      await limit(env, String(b.phone).replace(/\D/g, '').slice(-10), 'book', 6)
  }
  if (['slots', 'receipt'].includes(b.action))
    await limit(env, user?.authId || ip, 'read', 2400)
  return action(env, user, b)
}
export async function saveImage(env, k, url) {
  await env.DB.transaction((db) =>
    db.all(
      `INSERT INTO settings(key,value) VALUES ('images',?) ON CONFLICT(key)
 DO UPDATE SET value=(settings.value::jsonb||excluded.value::jsonb)::text`,
      JSON.stringify({ [k]: url }),
    ),
  )
  return { url }
}
