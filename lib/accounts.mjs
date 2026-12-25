import { must, numPhone } from './core.mjs'

// Authorisation always uses the current Supabase user's verified contact.
// The wallet mapping never confers the original user's staff permissions.
export function verified(raw) {
  const email = raw.email_confirmed_at ? raw.email?.toLowerCase() : ''
  const phone = raw.phone_confirmed_at ? numPhone(raw.phone) : ''
  must(raw.id && (email || phone), 'Verify a sign-in method first.', 401)
  return {
    authId: raw.id,
    userId: raw.id,
    email: email || '',
    phone: phone || '',
  }
}
export async function identify(DB, raw) {
  const actor = verified(raw)
  const link = await DB.transaction((db) =>
    db.one('select uid from linked_logins where auth_id=?', actor.authId),
  )
  return link ? { ...actor, userId: link.uid } : actor
}
export async function linkLogin(DB, actor, raw) {
  const second = verified(raw)
  must(
    actor && actor.authId === actor.userId && actor.userId !== second.userId,
    'Sign in with the original account first.',
  )
  return DB.transaction(async (db) => {
    await db.one('select pg_advisory_xact_lock(hashtext(?))', second.userId)
    const m = await db.one(
      'select email,phone from members where uid=? for update',
      actor.userId,
    )
    must(
      m &&
        ((actor.email === m.email && second.phone === m.phone) ||
          (actor.phone === m.phone && second.email === m.email)),
      'Verify the other contact on your member profile.',
    )
    must(
      !(await db.one('select uid from members where uid=?', second.userId)),
      'This sign-in has a separate wallet. Contact CTRL for help.',
    )
    await db.all(
      'insert into linked_logins(auth_id,uid) values(?,?)',
      second.userId,
      actor.userId,
    )
    await db.all(
      'update bookings set uid=? where uid=?',
      actor.userId,
      second.userId,
    )
    return { ok: true }
  })
}
