import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { verified, loginEmail } from './accounts.mjs'
import { localDemo } from './database.mjs'
import { must, Issue } from './core.mjs'

const options = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
}
import { url, publicKey } from './project.mjs'
export const authReady = () => !!publicKey && !localDemo()
export const emailReady = () =>
  authReady() && process.env.CTRL_EMAIL_ENABLED === 'true'
export function provider(storage = false) {
  const key = storage ? process.env.SUPABASE_STORAGE_SECRET : publicKey
  must(
    key && !localDemo(),
    storage
      ? 'Configure the media bucket and storage secret first.'
      : 'Sign-in is unavailable in this preview.',
    503,
  )
  return createClient(url, key, options)
}
const access = 'ctrl-access',
  refresh = 'ctrl-refresh'
const attributes = {
  httpOnly: true,
  sameSite: 'lax',
  path: '/',
  secure: process.env.NODE_ENV === 'production',
}
export function save(jar, session) {
  jar.set(access, session.access_token, {
    ...attributes,
    maxAge: Math.max(1, session.expires_in - 45),
  })
  jar.set(refresh, session.refresh_token, { ...attributes, maxAge: 30 * 86400 })
}
export async function current() {
  if (!authReady()) return null
  const token = (await cookies()).get(access)?.value
  if (!token) return null
  const { data, error } = await provider().auth.getUser(token)
  if (error || !data.user) return null
  return verified(data.user)
}
export async function authenticate(b) {
  const jar = await cookies(),
    auth = provider().auth
  if (b.action === 'signout') {
    const token = jar.get(access)?.value
    jar.delete(access)
    jar.delete(refresh)
    if (token) await auth.admin.signOut(token, 'local').catch(() => {})
    return { ok: true }
  }
  const email = loginEmail(b)
  must(emailReady(), 'Email codes are not available yet.', 503)
  if (b.action === 'send') {
    const { error } = await auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true },
    })
    if (error)
      throw new Issue(
        error.status === 429
          ? 'Too many requests. Wait before sending another code.'
          : 'Could not send a code. Check the address and delivery settings.',
        error.status === 429 ? 429 : 400,
      )
    return { ok: true }
  }
  must(
    typeof b.code === 'string' && /^\d{6,10}$/.test(b.code),
    'Enter the code from your email.',
  )
  const { data, error } = await auth.verifyOtp({
    email,
    type: 'email',
    token: b.code,
  })
  must(
    !error && data.session && data.user,
    'That code is invalid or expired. Request another code.',
  )
  must(
    verified(data.user).email === email,
    'Verify the same email address.',
    401,
  )
  save(jar, data.session)
  return { ok: true }
}
