import { url, publicKey } from './lib/project.mjs'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

// Refresh short-lived access tokens before server rendering or API calls.
// The API checks the access token with Supabase before granting permissions.
export async function proxy(req: NextRequest) {
  const refresh = req.cookies.get('ctrl-refresh')?.value
  const key = publicKey
  if (!key || !refresh || req.cookies.has('ctrl-access'))
    return NextResponse.next()
  const { data, error } = await createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).auth.refreshSession({ refresh_token: refresh })
  if (error || !data.session) {
    const res = NextResponse.next()
    if (error?.status === 400 || error?.status === 401)
      res.cookies.delete('ctrl-refresh')
    return res
  }
  const session = data.session
  req.cookies.set('ctrl-access', session.access_token)
  req.cookies.set('ctrl-refresh', session.refresh_token)
  const res = NextResponse.next({ request: { headers: req.headers } })
  const attrs = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
  }
  res.cookies.set('ctrl-access', session.access_token, {
    ...attrs,
    maxAge: Math.max(1, session.expires_in - 45),
  })
  res.cookies.set('ctrl-refresh', session.refresh_token, {
    ...attrs,
    maxAge: 2592000,
  })
  res.headers.set('Cache-Control', 'private, no-store')
  return res
}
export const config = {
  matcher: [
    '/',
    '/book',
    '/launch',
    '/staff',
    '/coins',
    '/confirmation',
    '/policies',
    '/api/ctrl',
  ],
}
