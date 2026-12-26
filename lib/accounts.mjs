import { must } from './core.mjs'

// Accept only Auth's confirmed email. Booking contacts and profile data
// must never identify a wallet or grant staff access.
export function verified(raw) {
  const email = raw?.email?.trim().toLowerCase()
  must(
    raw?.id && raw.email_confirmed_at && email,
    'Verify your email first.',
    401,
  )
  return { userId: raw.id, email }
}

export function loginEmail(request) {
  must(
    request.method === 'email' && !request.link,
    'Sign in with your email address.',
  )
  const email =
    typeof request.contact === 'string'
      ? request.contact.trim().toLowerCase()
      : ''
  must(
    email.length <= 180 && /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email),
    'Enter a valid email address.',
  )
  return email
}
