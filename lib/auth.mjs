import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { identify, linkLogin } from './accounts.mjs'
import { localDemo } from './database.mjs'
import { must, Issue, numPhone } from './core.mjs'

const options = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
}
import { url, publicKey } from './project.mjs'
import { remote } from './edge.mjs'
export const authReady = () => !!publicKey && !localDemo()
export const emailReady = () =>
  authReady() && process.env.CTRL_EMAIL_ENABLED === 'true'
export const smsReady = () =>
  authReady() && process.env.CTRL_SMS_ENABLED === 'true'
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
export async function current(env) {
  if (!authReady()) return null
  const token = (await cookies()).get(access)?.value
  if (!token) return null
  const { data, error } = await provider().auth.getUser(token)
  if (error || !data.user) return null
  return env.remote ? data.user : identify(env.DB, data.user)
}
export async function authenticate(env, b, actor) {
  const jar = await cookies(),
    auth = provider().auth
  if (b.action === 'signout') {
    const token = jar.get(access)?.value
    jar.delete(access)
    jar.delete(refresh)
    if (token) await auth.admin.signOut(token, 'local').catch(() => {})
    return { ok: true }
  }
  const phone = b.method === 'phone'
  must(phone || b.method === 'email', 'Choose an authentication method.')
  must(
    !phone || smsReady(),
    'Mobile codes will be available after SMS activation.',
  )
  must(phone || emailReady(), 'Email codes are not available yet.', 503)
  const target = phone
    ? { phone: numPhone(b.contact) }
    : { email: String(b.contact).trim().toLowerCase() }
  if (!phone)
    must(
      target.email.length <= 180 &&
        /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(target.email),
      'Enter a valid email address.',
    )
  if (b.link && env.remote) {
    must(actor, 'Sign in with the original account first.', 401)
    const account = await remote({ action: 'account' })
    must(
      account.member &&
        !account.linked &&
        account.member[b.method] === target[b.method] &&
        !actor[b.method],
      'Use your other registered contact.',
    )
  } else if (b.link) {
    must(
      actor && actor.authId === actor.userId,
      'Sign in with the original account first.',
      401,
    )
    const m = await env.DB.transaction((db) =>
      db.one('select phone,email from members where uid=?', actor.userId),
    )
    must(
      m && m[b.method] === target[b.method] && !actor[b.method],
      'Use your other registered contact.',
    )
  }
  if (b.action === 'send') {
    const { error } = await auth.signInWithOtp({
      ...target,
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
  must(/^\d{6,10}$/.test(b.code), 'Enter the code from your message.')
  const { data, error } = await auth.verifyOtp({
    ...target,
    type: phone ? 'sms' : 'email',
    token: b.code,
  })
  must(
    !error && data.session && data.user,
    'That code is invalid or expired. Request another code.',
  )
  if (b.link) {
    try {
      return env.remote
        ? await remote({
            action: 'linkLogin',
            secondToken: data.session.access_token,
          })
        : await linkLogin(env.DB, actor, data.user)
    } finally {
      await auth.signOut({ scope: 'local' }).catch(() => {})
    }
  }
  save(jar, data.session)
  return { ok: true }
}
