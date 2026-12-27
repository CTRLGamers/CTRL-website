// Public checks only. No bookings, sign-ins, notifications or payment writes.
import { first, ist, rate, prices, happy } from '../lib/catalog.mjs'
import { url, publicKey } from '../lib/project.mjs'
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
  if (process.argv.includes('--supabase')) {
    const settings = await fetch(url + '/auth/v1/settings', {
      headers: { apikey: publicKey },
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    })
    assert(settings.ok, 'Could not read the Supabase Auth settings')
    const auth = await settings.json()
    assert(
      auth.external?.email &&
        !auth.disable_signup &&
        auth.mailer_autoconfirm === false,
      'Enable email sign-up with email confirmation',
    )
    assert(
      auth.external.phone === false,
      'Disable the phone provider in Supabase',
    )
    const health = await fetch(url + '/functions/v1/ctrl-api/health', {
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    })
    assert(
      health.ok && (await health.json()).ready,
      'Check the Edge Function and database migrations',
    )
    console.log(
      'OK · Supabase database, verified email sign-up and disabled phone provider',
    )
  }
  const info = await request('/api/ctrl', { action: 'bootstrap' })
  assert(
    !info.signed && !info.admin && !info.owner && !info.bookingContact,
    'Expected guest access',
  )
  assert(
    prices.every(
      (key) =>
        Number.isInteger(info.cfg?.rates?.[key]) && info.cfg.rates[key] > 0,
    ) &&
      info.cfg.menu
        .trim()
        .split('\n')
        .every((line) => /.+ \| [1-9]\d*$/.test(line)),
    'Check menu and rate configuration',
  )
  const seen = new Set()
  for (const weekday of [1, 6]) {
    const anchor = new Date(first())
    const offset = ((weekday - anchor.getUTCDay() + 6) % 7) + 1
    const day = ist(+anchor + offset * 86400000).slice(0, 10)
    const result = await request('/api/ctrl', {
      action: 'slots',
      day,
      items: [{ key: 'pro', qty: 1, duration: 60 }],
    })
    assert(Array.isArray(result.slots) && result.prices, 'Missing schedule')
    for (const t of result.slots) {
      assert(
        Number.isInteger(t) && t >= 600 && t <= 1380 && t % 15 === 0,
        'Invalid slot',
      )
      assert.equal(
        result.prices[t],
        rate(info.cfg, 'pro', 60, day, t),
        'Price mismatch on ' + day,
      )
      seen.add(
        weekday === 6
          ? 'weekend'
          : happy(day, t, 60)
            ? 'happy hour'
            : 'evening',
      )
    }
  }
  console.log('OK · Guest access, menu and availability API')
  const pending = []
  for (const period of ['happy hour', 'evening', 'weekend']) {
    if (!seen.has(period))
      pending.push('No free Pro PC to verify ' + period + ' prices')
    else console.log('OK · Pro PC quotes for ' + period)
  }
  for (const [value, name] of [
    [info.emailEnabled, 'Email OTP'],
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
