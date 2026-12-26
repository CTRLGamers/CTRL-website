// Public checks only. No bookings, sign-ins, notifications or payment writes.
import { first, ist } from '../lib/catalog.mjs'
import assert from 'node:assert/strict'

async function check() {
  const base = new URL(process.argv[2] || 'http://127.0.0.1:3000')
  assert(
    !base.username &&
      !base.password &&
      (base.protocol === 'https:' ||
        (base.protocol === 'http:' &&
          ['localhost', '127.0.0.1'].includes(base.hostname))),
    'Use a public HTTPS deployment or a loopback address.',
  )
  async function request(path, payload) {
    const res = await fetch(new URL(path, base.origin), {
      redirect: 'error',
      signal: AbortSignal.timeout(25000),
      ...(payload
        ? {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-ctrl': 'site' },
            body: JSON.stringify(payload),
          }
        : {}),
    })
    assert(res.ok, path + ' returned ' + res.status)
    return payload ? res.json() : res.text()
  }
  for (const path of [
    '/',
    '/book',
    '/staff',
    '/coins',
    '/confirmation',
    '/launch',
    '/policies',
  ]) {
    const html = await request(path)
    assert(
      html.includes('<main') &&
        html.includes('CTRL') &&
        !html.includes('Booking services are temporarily unavailable'),
      path + ' did not load the connected website',
    )
    assert(!html.includes('sb_secret_'), 'Check server-only variables')
  }
  assert((await request('/robots.txt')).includes('Disallow: /staff'))
  assert((await request('/sitemap.xml')).includes('/book</loc>'))
  console.log('OK · All pages and search engine files loaded')
  const info = await request('/api/ctrl', { action: 'bootstrap' })
  assert(
    !info.signed && !info.admin && !info.owner && !info.bookingContact,
    'Expected guest access',
  )
  assert(
    info.cfg?.rates?.proHappy > 0 && info.cfg.menu.includes(' | '),
    'Check menu and rate configuration',
  )
  const day = ist(Date.parse(first()) + 86400000).slice(0, 10)
  const r = await request('/api/ctrl', {
    action: 'slots',
    day,
    items: [{ key: 'pro', qty: 1, duration: 60 }],
  })
  assert(
    Array.isArray(r.slots) &&
      r.prices &&
      r.slots.every((t) => Number.isInteger(t) && r.prices[t] > 0),
    'Check slot quotes',
  )
  console.log('OK · Guest access, menu and availability API')
  const pending = []
  for (const [value, name] of [
    [info.emailEnabled, 'Email OTP'],
    [info.smsEnabled, 'Mobile OTP'],
    [info.mailReady, 'Booking notification sender'],
    [!info.cfg.demo, 'Owner review of policies'],
  ]) {
    if (!value) pending.push(name)
  }
  if (pending.length) {
    console.warn('Pending · ' + pending.join(', '))
    process.exitCode = 2
  } else
    console.log(
      'Setup flags enabled. Verify real OTPs, staff sign-in and message delivery manually.',
    )
}
check().catch((e) => {
  console.error('Launch check failed · ' + e.message)
  process.exitCode = 1
})
