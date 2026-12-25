import { cookies } from 'next/headers'
import { url, publicKey } from './project.mjs'
import { Issue } from './core.mjs'

export async function remote(b, slot) {
  const token = (await cookies()).get('ctrl-access')?.value
  const headers = {
    apikey: publicKey,
    'content-type': slot ? 'image/webp' : 'application/json',
  }
  if (token) headers['x-ctrl-access'] = token
  const r = await fetch(
    url +
      '/functions/v1/ctrl-api' +
      (slot ? '?image=' + encodeURIComponent(slot) : ''),
    {
      method: 'POST',
      cache: 'no-store',
      headers,
      body: slot ? b : JSON.stringify(b),
      signal: AbortSignal.timeout(19000),
      redirect: 'error',
    },
  )
  const payload = await r.json().catch(() => null)
  if (!r.ok || !payload)
    throw new Issue(
      r.status < 500 && typeof payload?.error === 'string'
        ? payload.error
        : 'Lounge service is unavailable. Try again shortly.',
      r.ok ? 503 : r.status,
    )
  return payload
}
