import { PGlite } from '@electric-sql/pglite'
import { embeddedDatabase, migration } from '../lib/database.mjs'
import { after } from 'node:test'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { action, times, settings } from '../lib/core.mjs'
import { OPEN, today, first, ist } from '../lib/catalog.mjs'
const db = new PGlite()
after(() => db.close())
async function setup() {
  await db.exec('DROP SCHEMA IF EXISTS ctrl CASCADE;')
  await db.exec(await migration())
  const env = { CTRL_OWNER: 'owner@example.org', DB: embeddedDatabase(db) }
  const call =
    (u) =>
    (a, b = {}) =>
      action(env, u, { ...b, action: a })
  return {
    env,
    db,
    owner: call({ userId: 'staff', email: env.CTRL_OWNER }),
    anon: call(null),
    fan: call({ userId: 'member', email: 'user@example.org' }),
  }
}
const when = today() < OPEN ? OPEN : ist(Date.now() + 86400000).slice(0, 10)
const p = {
  name: 'Test Player',
  phone: '9999912345',
  email: 'user@example.org',
}
const ps = { key: 'ps', qty: 1, duration: 60 },
  pc = { key: 'pro', qty: 4, duration: 180 }
const b = {
  ...p,
  items: [ps],
  day: when,
  start: 720,
  price: [0, 6].includes(new Date(when).getUTCDay()) ? 199 : 149,
}
test('opening day, midnight and past slots', async () => {
  const { anon } = await setup()
  const s = times(OPEN, [ps], [], '2026-12-24T19:04:00.000Z')
  assert.equal(s[0].start, 720)
  assert.equal(s.at(-1).start, 1380)
  assert.equal(
    times('2027-02-02', [ps], [], '2027-02-02T15:16:00.000Z')[0].start,
    930,
  )
  await assert.rejects(anon('book', { ...b, day: '2026-12-31' }))
  await assert.rejects(anon('book', { ...b, start: 1395 }))
  await assert.rejects(anon('book', { ...b, price: 0 }))
  await assert.rejects(anon('book', { ...b, items: [{ ...ps, qty: 2 }] }))
})
test('simultaneous phone / web reservation, no duplicate or partial holds', async () => {
  const { db, anon, owner } = await setup()
  const out = await Promise.allSettled([
    anon('book', b),
    owner('book', { ...b, source: 'Phone' }),
  ])
  assert.equal(out.filter((v) => v.status === 'fulfilled').length, 1)
  const id = out.find((r) => r.status === 'fulfilled').value.id
  const slots = (await anon('slots', b)).slots
  assert(!slots.includes(735))
  assert(slots.includes(780))
  const mix = {
    ...b,
    items: [pc, ps],
    price: b.price + 12 * (b.price === 149 ? 119 : 159),
  }
  await assert.rejects(anon('book', mix))
  assert.equal(
    (await db.query('select count(*)::int n from ctrl.occupancy')).rows[0].n,
    4,
  )
  assert.equal((await owner('board')).messages.length, 2)
  await owner('status', { id, rev: 1, status: 'Cancelled' })
  assert.equal((await owner('board')).messages.length, 0)
  const r = await anon('book', mix)
  assert.equal(r.items.length, 2)
  assert.equal(
    (await db.query('select count(*)::int n from ctrl.occupancy')).rows[0].n,
    52,
  )
  assert.equal(
    (await anon('receipt', { id: r.id })).price,
    b.price + 12 * (b.price === 149 ? 119 : 159),
  )
})
test('walk-in edits, stale revision check, no customer data access', async () => {
  const { owner, anon, fan } = await setup()
  await assert.rejects(anon('board'))
  await assert.rejects(fan('board'))
  const { id } = await owner('book', { ...b, source: 'Walk-in' })
  await assert.rejects(anon('book', { ...b, edit: id, rev: 1 }))
  await owner('book', { ...b, edit: id, rev: 1, start: 750 })
  await assert.rejects(owner('status', { id, rev: 1, status: 'Cancelled' }))
  const board = await owner('board')
  assert.equal(board.messages.length, 2)
  assert.equal(board.bookings[0].units, 'ps1')
  assert.equal(
    (await owner('board', { date: '2027-12-31' })).bookings.length,
    0,
  )
  assert.equal((await owner('changes')).latest[0].rev, 2)
  assert.equal(board.bookings[0].source, 'Walk-in')
  assert.equal(board.bookings[0].start, 750)
  assert.equal((await anon('receipt', { id })).email, undefined)
})
test('events and registration share a contact, opt-out is sticky', async () => {
  const { anon, owner, fan } = await setup()
  await anon('signup', { ...p, consent: true, event: 'Offer' })
  await anon('signup', { ...p, phone: '+91 ' + p.phone, event: 'Tournament' })
  assert.equal((await owner('board')).contacts[0].consent, 1)
  await anon('optout', p)
  await fan('profile', {
    ...p,
    age: 22,
    category: 'Student',
    games: 'Dota',
    consent: true,
  })
  await fan('book', { ...b, consent: true })
  const { contacts, events } = await owner('board')
  assert.equal(contacts.length, 1)
  assert.equal(contacts[0].consent, -1)
  assert.equal(events.length, 2)
  assert(contacts[0].opted)
  assert.equal((await fan('account')).bookings.length, 1)
})
test('one credit per visit, feedback review, no double redemption', async () => {
  const { owner, fan, db, env } = await setup()
  await fan('profile', { ...p, age: 22, category: 'Student', games: 'Tekken' })
  for (let i = 0; i < 2; i++) {
    const r = await fan('book', { ...b, start: 720 + 60 * i })
    await db.query("update ctrl.bookings set day='2025-01-01' where id=$1", [
      r.id,
    ])
    await owner('status', {
      id: r.id,
      rev: 1,
      status: 'Completed',
      paid: b.price,
    })
    await assert.rejects(
      owner('status', { id: r.id, rev: 1, status: 'Completed', paid: b.price }),
    )
  }
  assert.equal((await fan('account')).balance, 20)
  const { cfg } = await settings(env)
  cfg.feedback = 5
  await owner('content', { cfg, staff: '', alerts: env.CTRL_OWNER })
  const feedback = await fan('claim', {
    category: 'Gaming feedback',
    detail: 'Great session',
  })
  await owner('review', { id: feedback.id, approve: true })
  await assert.rejects(owner('review', { id: feedback.id, approve: true }))
  const drink = await fan('claim', { category: 'Café', credit: 2 })
  await assert.rejects(fan('claim', { category: 'Café', credit: 2 }))
  await assert.rejects(owner('review', { id: drink.id, approve: true }))
  const sale = {
    phone: p.phone,
    price: 70,
    paid: 68,
    claim: drink.id,
    receipt: 'DEMO1',
  }
  await owner('cafe', sale)
  await assert.rejects(owner('cafe', { ...sale, receipt: 'DEMO2' }))
  await assert.rejects(owner('review', { id: drink.id, approve: true }))
  assert.equal((await fan('account')).balance, 5)
})
test('configurable prices and sender, email delivery with mock provider', async () => {
  const { owner, env, anon } = await setup()
  const { cfg } = await settings(env)
  cfg.rates.ps = cfg.rates.psHappy = 300
  await owner('content', { cfg, staff: '', alerts: env.CTRL_OWNER })
  await assert.rejects(anon('book', b))
  env.RESEND_API_KEY = 'local-test'
  env.CTRL_FROM = 'local@example.org'
  const list = [],
    orig = globalThis.fetch
  try {
    globalThis.fetch = async (url, opts) => {
      list.push(JSON.parse(opts.body))
      return new Response('{}')
    }
    const r = await anon('book', { ...b, price: 300 })
    assert(r.emailed)
    assert.equal(list.length, 2)
    assert(list.every((q) => q.text.includes(r.id) && q.text.includes('300')))
    assert.equal((await owner('board')).messages.length, 0)
  } finally {
    globalThis.fetch = orig
  }
})
test('working creator profile, social verification and authorised desk staff', async () => {
  const { fan, owner, env, anon } = await setup()
  const profile = {
    ...p,
    age: 26,
    games: 'Racing',
    category: 'Working professional',
    influencer: true,
    location: 'Sarjapura',
    stay: 'Demo PG',
    linkedin: 'https://example.org/work',
  }
  await assert.rejects(fan('profile', profile))
  await fan('profile', {
    ...profile,
    instagram: 'https://example.org/instagram',
    youtube: 'https://example.org/videos',
  })
  const { cfg } = await settings(env)
  cfg.social = 5
  const staff = { userId: 'desk', email: 'desk@example.org' }
  const desk = (a, b = {}) => action(env, staff, { action: a, ...b })
  await assert.rejects(anon('changes'))
  await assert.rejects(desk('board'))
  await owner('content', { cfg, staff: staff.email, alerts: env.CTRL_OWNER })
  await assert.rejects(desk('content', { cfg, alerts: env.CTRL_OWNER }))
  assert.equal((await desk('board')).members.length, 1)
  const claim = await fan('claim', {
    category: 'Social follow',
    detail: '@demo · proof at desk',
  })
  assert.equal((await fan('account')).balance, 0)
  await assert.rejects(fan('review', { id: claim.id, approve: true }))
  await desk('review', { id: claim.id, approve: true })
  assert.equal((await fan('account')).balance, cfg.social)
  assert.equal((await fan('account')).member.stay, profile.stay)
  await owner('content', { cfg, staff: '', alerts: env.CTRL_OWNER })
  await assert.rejects(desk('board'))
})
test('concurrent café and gaming reward requests cannot overcommit a balance', async () => {
  const { fan, owner, db } = await setup()
  await fan('profile', { ...p, age: 26, games: 'CS2', category: 'Student' })
  await db.exec(
    "INSERT INTO ctrl.ledger VALUES ('opening','member',200,'Opening balance','staff','2026-12-24')",
  )
  const result = await Promise.allSettled(
    ['Gaming', 'Café'].map((category) =>
      fan('claim', { category, credit: 15 }),
    ),
  )
  assert.equal(result.filter((x) => x.status === 'fulfilled').length, 1)
  const a = await fan('account')
  assert(a.held > 0 && a.held <= 200)
  await owner('review', { id: a.claims[0].id, approve: false })
  const next = await fan('account')
  assert.equal(next.held, 0)
  assert.equal(next.balance, 200)
})

import { earn } from '../lib/catalog.mjs'
import { verified, identify, linkLogin } from '../lib/accounts.mjs'
import { bootstrap, execute, failure } from '../lib/service.mjs'

test('credit applies only once, rewards use complete hundreds actually paid per bill', async () => {
  const { owner, fan } = await setup()
  assert.deepEqual(
    [0, 99, 100, 199, 200, 450, 799].map(earn),
    [0, 0, 10, 10, 20, 40, 70],
  )
  await fan('profile', { ...p, age: 23, category: 'Student', games: 'Dota' })
  const bill = { price: 450, paid: 450, receipt: '001', phone: p.phone }
  const results = await Promise.allSettled([
    owner('cafe', bill),
    owner('cafe', bill),
  ])
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1)
  assert.equal((await fan('account')).balance, 40)
  const claim = await fan('claim', { category: 'Café', credit: 4 })
  const applied = {
    ...bill,
    price: 201,
    paid: 197,
    receipt: '002',
    claim: claim.id,
  }
  await assert.rejects(owner('cafe', { ...applied, paid: 201 }))
  const during = await fan('account')
  assert.equal(during.held, 40)
  assert.equal(during.balance, 40)
  await assert.rejects(owner('cafe', { ...applied, claim: 'BADID' }))
  assert.equal((await owner('cafe', applied)).bonus, 10)
  const paid = await fan('account')
  assert.equal(paid.balance, 10)
  assert.equal(paid.held, 0)
  assert.equal((await owner('board')).payments.length, 2)
})

test('verified email owner only, shared wallet with another verified login never confers staff rights', async () => {
  const { env } = await setup()
  assert.throws(() =>
    verified({
      id: 'mock',
      email: env.CTRL_OWNER,
      user_metadata: { email_verified: true },
    }),
  )
  const primary = verified({
    id: 'primary',
    email: env.CTRL_OWNER,
    email_confirmed_at: '2026-12-25',
  })
  const secondary = {
    id: 'mobile',
    phone: p.phone,
    phone_confirmed_at: '2026-12-25',
    email: env.CTRL_OWNER,
  }
  const flags = await bootstrap(env, primary)
  assert.ok(flags.owner && flags.admin)
  await action(env, primary, {
    action: 'profile',
    ...p,
    age: 21,
    games: 'Dota',
    category: 'Student',
  })
  await assert.rejects(
    linkLogin(env.DB, primary, { ...secondary, phone: '8888888888' }),
  )
  await assert.rejects(
    linkLogin(env.DB, primary, { ...secondary, phone_confirmed_at: null }),
  )
  await linkLogin(env.DB, primary, secondary)
  const alt = await identify(env.DB, secondary)
  assert.equal(alt.userId, primary.userId)
  assert.equal(alt.email, '')
  assert.equal(
    (await action(env, alt, { action: 'account' })).member.name,
    p.name,
  )
  await assert.rejects(action(env, alt, { action: 'board' }))
  const flags2 = await bootstrap(env, alt)
  assert.ok(flags2.signed && !flags2.admin && !flags2.owner)
  await assert.rejects(
    linkLogin(env.DB, alt, {
      id: 'rogue',
      email: p.email,
      email_confirmed_at: '2026-12-25',
    }),
  )
})

test('gateway exposes public setup, normalises errors and throttles duplicate writes', async () => {
  const { env } = await setup()
  const state = await execute(
    env,
    null,
    { action: 'bootstrap', email: env.CTRL_OWNER },
    'test',
  )
  assert.equal(state.admin, false)
  assert.equal(state.staff, undefined)
  assert.equal(state.alerts, undefined)
  assert.equal(state.cfg.demo, true)
  const run = async (body) => {
    try {
      return await execute(env, null, body, 'test')
    } catch (e) {
      return failure(e)
    }
  }
  assert.equal((await run({ action: 'board', owner: true })).status, 403)
  assert.equal((await run({ action: 'account' })).status, 401)
  for (let i = 0; i < 6; i++)
    assert.equal((await run({ ...b, action: 'book', price: 0 })).status, 409)
  assert.equal((await run({ ...b, action: 'book' })).status, 429)
})

test('a retried checkout request cannot reserve a second free PC', async () => {
  const { anon, owner } = await setup()
  const selection = {
    ...b,
    price: b.price === 149 ? 357 : 477,
    items: [{ ...pc, qty: 1 }],
    attempt: crypto.randomUUID(),
  }
  const [r1, r2] = await Promise.all([
    anon('book', selection),
    anon('book', selection),
  ])
  assert.equal(r1.id, r2.id)
  assert.equal((await owner('board')).bookings.length, 1)
  assert.equal((await owner('board')).messages.length, 2)
  assert.equal(r2.email, undefined)
})
test('happy cutoffs, weekend, bundle, chair, desk and unwind', async () => {
  const { anon } = await setup()
  const day = '2099-01-05'
  const book = (key, duration, start, price, bundle = false) =>
    anon('book', {
      ...b,
      day,
      items: [{ key, duration, qty: 1, bundle }],
      start,
      price,
    })
  await book('sim', 60, 960, 349)
  await book('sim', 60, 975, 449)
  await book('pro', 180, 840, 399, true)
  await assert.rejects(book('pro', 180, 855, 399, true))
  await book('chair', 20, 990, 149)
  await anon('book', {
    ...b,
    day,
    start: 600,
    items: [
      { key: 'desk', duration: 600, qty: 1 },
      { key: 'foot', duration: 20, qty: 1 },
    ],
    price: 498,
  })
  await anon('book', { ...b, day: '2099-01-10', price: 199 })
  assert.equal(
    times('2099-01-10', [{ key: 'desk', duration: 240, qty: 1 }], []).length,
    0,
  )
})
