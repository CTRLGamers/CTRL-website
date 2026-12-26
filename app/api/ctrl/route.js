import { createHash } from 'node:crypto'
import {
  json,
  failure,
  execute,
  limit,
  saveImage,
} from '../../../lib/service.mjs'
import { remote } from '../../../lib/edge.mjs'
import { must, isOwner } from '../../../lib/core.mjs'
import { runtime } from '../../../lib/database.mjs'
import {
  current,
  authenticate,
  provider,
  smsReady,
  emailReady,
} from '../../../lib/auth.mjs'
import { photos } from '../../../lib/catalog.mjs'
import sharp from 'sharp'

export const dynamic = 'force-dynamic'
async function image(env, user, k, req) {
  must(
    env.remote
      ? user && (await remote({ action: 'bootstrap' })).owner
      : isOwner(env, user),
    'Owner access required.',
    403,
  )
  must(
    photos.includes(k) &&
      ['image/jpeg', 'image/webp', 'image/png'].includes(
        req.headers.get('content-type'),
      ),
    'Select a JPG, PNG or WebP.',
  )
  const bytes = await req.arrayBuffer()
  must(
    bytes.byteLength <= 4000000 && bytes.byteLength > 50,
    'Use an image below 4 MB.',
  )
  const file = await sharp(Buffer.from(bytes), { limitInputPixels: 24000000 })
    .rotate()
    .resize({ width: 2000, withoutEnlargement: true })
    .webp({ quality: 86 })
    .toBuffer()
    .catch(() => null)
  must(file, 'This image could not be decoded.')
  if (env.remote) return remote(file, k)
  const bucket = provider(true).storage.from('ctrl-media')
  const path = k + '-' + crypto.randomUUID() + '.webp'
  const { error } = await bucket.upload(path, file, {
    contentType: 'image/webp',
  })
  must(!error, 'Check the ctrl-media bucket and upload settings.')
  const url = bucket.getPublicUrl(path).data.publicUrl
  return saveImage(env, k, url)
}
export async function POST(req) {
  try {
    const h = req.headers
    must(
      h.get('x-ctrl') === 'site' &&
        (!h.get('sec-fetch-site') || h.get('sec-fetch-site') === 'same-origin'),
      'Open the form on CTRL.',
      403,
    )
    const env = await runtime()
    const slot = new URL(req.url).searchParams.get('image')
    if (slot) return json(await image(env, await current(env), slot, req))
    must(
      h.get('content-type')?.includes('application/json') &&
        Number(h.get('content-length')) <= 80000,
    )
    const raw = await req.text()
    must(raw.length <= 80000)
    const b = JSON.parse(raw)
    must(b && typeof b.action === 'string')
    const ip =
      h.get('x-vercel-forwarded-for')?.split(',')[0] ||
      h.get('x-real-ip') ||
      'local'
    const auth = ['send', 'verify', 'signout'].includes(b.action)

    if (auth) {
      if (b.action !== 'signout') {
        if (env.remote) throttle(ip, b.action)
        else await limit(env, ip, b.action, b.action === 'send' ? 15 : 45)
      }
      return json(
        await authenticate(env, b, b.link ? await current(env) : null),
      )
    }
    must(b.action !== 'linkLogin', 'Use the profile page to link accounts.')
    if (b.action === 'bootstrap') {
      const info = env.remote
        ? await remote(b)
        : await execute(env, await current(env), b, ip)
      return json({
        ...info,
        emailEnabled: emailReady(),
        smsEnabled: smsReady(),
      })
    }
    if (env.remote) {
      if (['book', 'signup', 'optout'].includes(b.action)) throttle(ip, 'write')
      return json(await remote(b))
    }
    return json(await execute(env, await current(env), b, ip))
  } catch (e) {
    return failure(e)
  }
}

// First line of defence at the page server, in addition to Auth's own
// delivery limits and shared Postgres quotas checked inside the function.
const hits = new Map()
function throttle(ip, bucket) {
  const key = createHash('sha256')
    .update(ip + ':' + bucket)
    .digest('hex')
  const now = Date.now()
  if (hits.size > 3000)
    for (const [k, h] of hits) if (h.until <= now) hits.delete(k)
  let item = hits.get(key)
  if (!item || item.until <= now) {
    must(hits.size < 10000, 'Try again later.', 429)
    item = { count: 0, until: now + 600000 }
    hits.set(key, item)
  }
  must(
    ++item.count <= (bucket === 'send' ? 8 : 35),
    'Too many requests. Please try again later.',
    429,
  )
}
