import { PGlite } from '@electric-sql/pglite'
import { embeddedDatabase, migration } from '../lib/database.mjs'
import { database } from '../lib/adapter.mjs'
import { after } from 'node:test'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { action, times, settings } from '../lib/core.mjs'
import {
  OPEN,
  today,
  first,
  ist,
  untilOpening,
  happy,
} from '../lib/catalog.mjs'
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
  const opening = Date.parse('2027-01-01T06:30:00Z')
  assert.equal(untilOpening(opening - 1), 1)
  assert.equal(untilOpening(opening), 0)
  assert.equal(untilOpening(opening + 1), 0)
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
test('Postgres infers text for the pre-serialized station allocation', async () => {
  const { anon, env, db } = await setup()
  let allocationType
  env.DB = database((work) =>
    db.transaction((tx) =>
      work(async (sql, args) => {
        if (sql.includes('INSERT INTO occupancy')) {
          await tx.exec('PREPARE allocation AS ' + sql)
          const { rows } = await tx.query(
            "SELECT parameter_types[3]::text AS type FROM pg_prepared_statements WHERE name = 'allocation'",
          )
          await tx.exec('DEALLOCATE allocation')
          allocationType = rows[0].type
        }
        return (await tx.query(sql, args)).rows
      }),
    ),
  )
  await anon('book', b)
  assert.equal(allocationType, 'text')
})
const approve = (owner, id) =>
  owner('status', { id, rev: 1, status: 'Confirmed' })
test('one hour Pro PC requests need verified staff approval, including signed-in customers', async () => {
  const { anon, fan, owner, env, db } = await setup()
  const request = {
    ...b,
    items: [{ key: 'pro', qty: 1, duration: 60 }],
    price: b.price === 149 ? 119 : 159,
    source: 'Phone',
    status: 'Confirmed',
    attempt: crypto.randomUUID(),
  }
  const r = await anon('book', request)
  assert.equal(r.status, 'Pending')
  assert.equal((await owner('board')).bookings[0].source, 'Website')
  assert.equal((await owner('changes')).latest[0].status, 'Pending')
  assert.equal((await anon('book', request)).status, 'Pending')
  const { id } = r
  const review = { id, rev: 1, status: 'Declined' }
  await assert.rejects(approve(anon, id), { status: 403 })
  await assert.rejects(fan('status', review), { status: 403 })
  await assert.rejects(
    owner('status', { id, rev: 1, status: 'Completed', paid: r.price }),
    { status: 409 },
  )
  await assert.rejects(owner('book', { ...request, edit: id, rev: 1 }), {
    status: 409,
  })
  const { cfg } = await settings(env)
  await owner('content', {
    cfg,
    staff: 'desk@example.org',
    alerts: env.CTRL_OWNER,
  })
  const desk = (a, data) =>
    action(
      env,
      { userId: 'desk', email: 'desk@example.org' },
      { ...data, action: a },
    )
  assert.equal((await approve(desk, id)).status, 'Confirmed')
  assert.equal((await anon('receipt', { id })).status, 'Confirmed')
  await assert.rejects(owner('status', review), { status: 409 })
  await assert.rejects(approve(owner, id), { status: 409 })
  const member = await fan('book', {
    ...request,
    source: 'Walk-in',
    attempt: crypto.randomUUID(),
  })
  assert.equal(member.status, 'Pending')
  assert.equal((await owner('board')).bookings[0].id, member.id)
  await desk('status', { ...review, id: member.id })
  assert.equal((await fan('receipt', { id: member.id })).status, 'Declined')
  assert.equal(
    (await db.query('select count(*)::int n from ctrl.payments')).rows[0].n,
    0,
  )
  assert.equal(
    (await owner('book', { ...b, source: 'Phone' })).status,
    'Confirmed',
  )
})
test('private receipt reference shows current status and no customer contact fields', async () => {
  const { anon, owner } = await setup()
  const { id } = await anon('book', b)
  assert.match(id, /^CTRL-[0-9A-F]{20}$/)
  await assert.rejects(anon('receipt', { id: id.slice(0, -1) }), {
    status: 404,
  })
  const receipt = await anon('receipt', { id })
  for (const k of ['phone', 'name', 'email', 'uid', 'actor'])
    assert.equal(receipt[k], undefined)
  assert.equal(receipt.status, 'Pending')
  await approve(owner, id)
  assert.equal((await anon('receipt', { id })).status, 'Confirmed')
  await owner('status', { id, rev: 2, status: 'Cancelled' })
  assert.equal((await anon('receipt', { id })).status, 'Cancelled')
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
  if (out[0].status === 'fulfilled') {
    await owner('status', { id, rev: 1, status: 'Declined' })
    const remaining = (await owner('board')).messages
    assert.equal(remaining.length, 1)
    assert.match(remaining[0].subject, /declined/i)
  } else {
    await owner('status', { id, rev: 1, status: 'Cancelled' })
    assert.equal((await owner('board')).messages.length, 0)
  }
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
    await approve(owner, r.id)
    await db.query("update ctrl.bookings set day='2025-01-01' where id=$1", [
      r.id,
    ])
    await owner('status', {
      id: r.id,
      rev: 2,
      status: 'Completed',
      paid: b.price,
    })
    await assert.rejects(
      owner('status', { id: r.id, rev: 2, status: 'Completed', paid: b.price }),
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
  await db.exec("update ctrl.ledger set created='2020-01-01' where delta>0")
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
  assert.equal((await fan('account')).balance, 24)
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
    assert.match(list[0].subject, /request received/i)
    assert.match(list[0].text, /wait for staff approval/i)
    assert.match(list[1].subject, /approval required/i)
    assert.doesNotMatch(list[0].subject, /confirmed/i)
    const result = await approve(owner, r.id)
    assert.equal(result.emailed, true)
    assert.equal(result.staffEmailed, true)
    await assert.rejects(approve(owner, r.id), { status: 409 })
    assert.equal(list.length, 4)
    assert.match(list[2].subject, /booking confirmed/i)
    assert.equal(list[2].to[0], p.email)
    assert.deepEqual(list[3].to, [env.CTRL_OWNER])
    assert.equal(list[3].subject, list[2].subject)
    assert.ok(list[3].text.includes(p.phone))
    assert.ok(!list[2].text.includes(p.phone))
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
test('concurrent café reward requests cannot overcommit a balance', async () => {
  const { fan, owner, db } = await setup()
  await fan('profile', { ...p, age: 26, games: 'CS2', category: 'Student' })
  await db.exec(
    "INSERT INTO ctrl.ledger VALUES ('opening','member',200,'Opening balance','staff','2026-12-24')",
  )
  const result = await Promise.allSettled(
    ['Café', 'Café'].map((category) => fan('claim', { category, credit: 16 })),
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
import { verified, loginEmail } from '../lib/accounts.mjs'
import { bootstrap, execute, failure } from '../lib/service.mjs'

test('credit applies only once, rewards use complete hundreds actually paid per bill', async () => {
  const { owner, fan, db } = await setup()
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
  await assert.rejects(
    fan('claim', { category: 'Café', credit: 4 }),
    /eligible/,
  )
  await db.exec("update ctrl.ledger set created='2020-01-01' where delta>0")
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
  assert.equal(during.held, 2)
  assert.equal(during.balance, 40)
  await assert.rejects(owner('cafe', { ...applied, claim: 'BADID' }))
  assert.equal((await owner('cafe', applied)).bonus, 10)
  const paid = await fan('account')
  assert.equal(paid.balance, 48)
  assert.equal(paid.held, 0)
  assert.equal((await owner('board')).payments.length, 2)
})

test('only email requests are accepted for sending and verifying codes', () => {
  for (const action of ['send', 'verify']) {
    const email = { action, method: 'email', contact: '  USER@EXAMPLE.ORG  ' }
    assert.equal(loginEmail(email), p.email)
    for (const change of [
      { method: 'phone', contact: p.phone },
      { method: 'sms', contact: p.phone },
      { method: undefined },
      { contact: p.phone },
      { link: true },
    ])
      assert.throws(() => loginEmail({ ...email, ...change }), { status: 400 })
  }
})

test('only confirmed emails identify members and staff', async () => {
  const { env } = await setup()
  const phone = {
    id: 'mobile',
    phone: p.phone,
    phone_confirmed_at: '2026-12-25',
  }
  assert.throws(() => verified(phone), { status: 401 })
  assert.throws(
    () =>
      verified({
        ...phone,
        email: env.CTRL_OWNER,
        user_metadata: { email_verified: true },
      }),
    { status: 401 },
  )
  const primary = verified({
    id: 'primary',
    email: env.CTRL_OWNER.toUpperCase(),
    email_confirmed_at: '2026-12-25',
  })
  const flags = await bootstrap(env, primary)
  assert.ok(flags.owner && flags.admin)
  const member = verified({
    ...phone,
    email: p.email,
    email_confirmed_at: '2026-12-25',
  })
  assert.deepEqual(member, { userId: phone.id, email: p.email })
  await action(env, member, {
    action: 'profile',
    ...p,
    email: env.CTRL_OWNER,
    age: 21,
    games: 'Dota',
    category: 'Student',
  })
  const account = await action(env, member, { action: 'account' })
  assert.equal(account.member.email, p.email)
  assert.equal(account.member.phone, '+91' + p.phone)
  assert.equal(account.linked, undefined)
  await assert.rejects(action(env, member, { action: 'board' }), {
    status: 403,
  })
  const oldLink = { action: 'linkLogin' }
  await assert.rejects(execute(env, member, oldLink, 'test'), { status: 403 })
  await assert.rejects(execute(env, primary, oldLink, 'test'), { status: 404 })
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
  assert.equal(state.cfg.demo, false)
  for (const key of ['feedback', 'social', 'repeatVisit'])
    assert.equal(state.cfg[key], 0)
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
  await book('sim', 60, 975, 349)
  await book('pro', 180, 840, 399, true)
  await book('pro', 180, 1005, 399, true)
  await assert.rejects(book('pro', 180, 1020, 399, true))
  await book('chair', 20, 990, 149)
  await anon('book', {
    ...b,
    day,
    start: 600,
    items: [
      { key: 'desk', duration: 600, qty: 1 },
      { key: 'foot', duration: 15, qty: 1 },
    ],
    price: 498,
  })
  await anon('book', { ...b, day: '2099-01-10', price: 199 })
  assert.equal(
    times('2099-01-10', [{ key: 'desk', duration: 240, qty: 1 }], []).length,
    0,
  )
})

const dayPass = {
  ...b,
  items: [{ key: 'desk', qty: 1, duration: 600 }],
  price: 449,
}
const complete = (owner, id, paid) =>
  owner('status', { id, rev: 2, status: 'Completed', paid })
async function setVisit(db, id, day = today()) {
  await db.query('update ctrl.bookings set day=$1,start=0 where id=$2', [
    day,
    id,
  ])
}
test('guest full-day pass uses a shared ₹200 balance with stale-checkout protection', async () => {
  const { db, owner, anon, fan } = await setup()
  const { id: passId } = await anon('book', dayPass)
  const check = () => owner('pass', { passId })
  await assert.rejects(anon('pass', { passId }), /Staff/)
  await assert.rejects(fan('pass', { passId }), /Staff/)
  await approve(owner, passId)
  await setVisit(db, passId)
  await assert.rejects(check(), /payment/)
  await complete(owner, passId, 449)
  assert.deepEqual(await check(), { name: p.name, id: passId, remaining: 200 })
  const bill = { passId, receipt: 'A12', price: 89, paid: 0 }
  await assert.rejects(owner('cafe', { ...bill, paid: 89 }))
  assert.equal((await check()).remaining, 200)
  assert.equal((await owner('cafe', bill)).passCredit, 89)
  await assert.rejects(owner('cafe', bill))
  const receipt = await anon('receipt', { id: passId })
  assert.equal(receipt.passRemaining, 111)
  assert.equal(receipt.name, undefined)
  const attempts = await Promise.allSettled(
    ['A13', 'A14'].map((receipt) =>
      owner('cafe', { passId, receipt, price: 180, paid: 69 }),
    ),
  )
  assert.equal(attempts.filter((v) => v.status === 'fulfilled').length, 1)
  await assert.rejects(check(), /already been used/)
  const report = (await owner('board')).payments
  assert.equal(
    report.reduce((t, r) => t + r.pass_credit, 0),
    200,
  )
  assert.equal(report.filter((r) => r.pass_id === passId).length, 2)
  assert.equal(report.length, 3)
})
test('pass credit respects the date, proof of payment, member identity and net coin earnings', async () => {
  const { db, owner, fan, anon, env } = await setup()
  await fan('profile', { ...p, age: 23, category: 'Student', games: 'Dota' })
  const info = await bootstrap(env, { userId: 'member', email: p.email })
  assert.equal(info.bookingContact.phone, '+91' + p.phone)
  assert.equal((await bootstrap(env, null)).bookingContact, undefined)
  await assert.rejects(
    fan('book', { ...dayPass, phone: '9999922333' }),
    /registered/,
  )
  const { id: passId } = await fan('book', dayPass)
  await approve(owner, passId)
  await setVisit(db, passId, '2020-01-01')
  await complete(owner, passId, 449)
  await assert.rejects(owner('pass', { passId }), /visit date/)
  await setVisit(db, passId)
  const { id } = await anon('book', b)
  await assert.rejects(owner('pass', { passId: id }), /full-day/)
  const other = { userId: 'other', email: 'someone@example.org' }
  await action(env, other, {
    action: 'profile',
    ...p,
    phone: '8888899999',
    age: 22,
    category: 'Student',
    games: 'Dota',
  })
  await assert.rejects(
    owner('cafe', {
      passId,
      receipt: 'X1',
      price: 300,
      paid: 100,
      phone: '8888899999',
    }),
    /pass holder/,
  )
  await assert.rejects(
    fan('claim', { category: 'Café', credit: 4 }),
    /eligible/,
  )
  await db.exec("update ctrl.ledger set created='2020-01-01' where delta>0")
  const claim = await fan('claim', { category: 'Café', credit: 4 })
  const bill = {
    passId,
    price: 303,
    paid: 99,
    phone: p.phone,
    receipt: 'Q1',
    claim: claim.id,
  }
  await assert.rejects(
    owner('cafe', { ...bill, price: 201, paid: 0 }),
    /exceeds/,
  )
  const paid = await owner('cafe', bill)
  assert.equal(paid.credit, 204)
  assert.equal(paid.bonus, 0)
  assert.equal((await fan('account')).balance, 38)
})
test('desk cap includes linked reservations but ignores cancellations and the edited order itself', async () => {
  const { anon, owner } = await setup()
  const { id } = await anon('book', dayPass)
  const hour = {
    ...dayPass,
    items: [{ key: 'desk', qty: 1, duration: 60 }],
    start: 1320,
    price: 99,
  }
  await assert.rejects(anon('book', hour), /10 hours/)
  await approve(owner, id)
  await owner('book', { ...dayPass, edit: id, rev: 2 })
  await owner('status', { id, rev: 3, status: 'Cancelled' })
  await anon('book', hour)
  await assert.rejects(
    owner('book', { ...dayPass, source: 'Phone' }),
    /10 hours/,
  )
})
test('server quotes weekday prices including a session that runs past 5pm', async () => {
  const { anon } = await setup()
  let day = when
  while (new Date(day).getUTCDay() !== 1)
    day = ist(Date.parse(day) + 86400000).slice(0, 10)
  const result = await anon('slots', { day, items: [ps] })
  assert.equal(result.prices[960], 149)
  assert.equal(result.prices[600], 149)
  assert.equal(result.prices[975], 149)
  assert.equal(result.prices[1005], 149)
  assert.equal(result.prices[1020], 199)
  assert.equal(result.slots.length, Object.keys(result.prices).length)
  assert.equal(happy(day, 599), false)
  assert.equal(happy(day, 1019), true)
  const sprint = [{ key: 'desk', qty: 1, duration: 240 }]
  const hours = await anon('slots', { day, items: sprint })
  assert.equal(hours.slots.at(-1), 1005)
  assert.equal(hours.prices[1005], 249)
  await assert.rejects(
    anon('book', { ...b, day, start: 1005, price: 199 }),
    /Rates changed/,
  )
  const r = await anon('book', { ...b, day, start: 1005, price: 149 })
  assert.equal(r.status, 'Pending')
  assert.equal(r.price, 149)
})
test('optional repeat-visit reward only once per later paid day, never on split or café bills', async () => {
  const { env, owner, fan, db } = await setup()
  const { cfg } = await settings(env)
  assert.equal(cfg.repeatVisit, 0)
  await owner('content', {
    cfg: { ...cfg, repeatVisit: 25 },
    staff: '',
    alerts: env.CTRL_OWNER,
  })
  await fan('profile', { ...p, age: 23, category: 'Student', games: 'Dota' })
  for (const [i, day] of ['2020-02-05', '2020-02-06', '2020-02-06'].entries()) {
    const { id } = await fan('book', { ...b, start: b.start + 60 * i })
    await approve(owner, id)
    await setVisit(db, id, day)
    const sale = await complete(owner, id, b.price)
    assert.equal(sale.bonus, i === 1 ? 35 : 10)
  }
  assert.equal((await fan('account')).balance, 55)
})
test('expired sessions cannot silently submit a guest booking in place of a member', async () => {
  const { anon, owner } = await setup()
  await assert.rejects(anon('book', { ...b, requireAccount: true }), /expired/)
  assert.equal((await owner('board')).bookings.length, 0)
})
test('new pass ledger is private and the local migrations can be replayed', async () => {
  const { db } = await setup()
  await db.exec(await migration())
  const table = await db.query(
    "select relrowsecurity as enabled from pg_class where oid='ctrl.pass_redemptions'::regclass",
  )
  assert.equal(table.rows[0].enabled, true)
  const versions = await db.query(
    'select count(*)::int as n from ctrl.schema_versions',
  )
  assert.equal(versions.rows[0].n, 2)
})

test('Brevo separates receipts and staff mail, queues failures and retries with the same key', async () => {
  const { env, owner, anon } = await setup()
  env.BREVO_API_KEY = 'test-only'
  env.CTRL_ALERTS = env.CTRL_OWNER
  env.CTRL_FROM = 'sender@example.org'
  const calls = [],
    original = globalThis.fetch
  try {
    globalThis.fetch = async (url, opts) => {
      const body = JSON.parse(opts.body)
      calls.push({ url, key: opts.headers['api-key'], body })
      if (body.to[0].email === p.email && calls.length <= 2)
        return new Response('{}', { status: 429 })
      return Response.json({ messageId: 'test-accepted' }, { status: 201 })
    }
    const booking = await anon('book', b)
    assert.equal(booking.emailed, false)
    assert.equal((await anon('receipt', { id: booking.id })).emailQueued, true)
    const board = await owner('board')
    assert.equal(board.mailReady, true)
    assert.equal(board.messages.length, 1)
    assert.equal(board.messages[0].recipient, p.email)
    await owner('retry', { id: board.messages[0].id })
    assert.equal((await anon('receipt', { id: booking.id })).emailQueued, false)
    assert.equal((await owner('board')).messages.length, 0)
    assert.equal(calls.length, 3)
    for (const { url, key, body } of calls) {
      assert.equal(url, 'https://api.brevo.com/v3/smtp/email')
      assert.equal(key, env.BREVO_API_KEY)
      assert.equal(body.sender.email, env.CTRL_FROM)
      assert.equal(body.replyTo.email, env.CTRL_FROM)
      assert.equal(body.to.length, 1)
      assert(body.textContent.includes(booking.id))
    }
    assert.equal(
      calls.filter((c) => c.body.to[0].email === env.CTRL_OWNER).length,
      1,
    )
    assert.equal(calls[2].body.headers.idempotencyKey, board.messages[0].id)
  } finally {
    globalThis.fetch = original
  }
})
test('approval queues only the rejected confirmation and retries it independently', async () => {
  for (const staffFailure of [true, false]) {
    const { env, owner, anon } = await setup()
    env.BREVO_API_KEY = 'test-only'
    env.CTRL_FROM = 'sender@example.org'
    env.CTRL_ALERTS = 'desk@example.org'
    const failed = staffFailure ? env.CTRL_ALERTS : p.email
    const original = globalThis.fetch
    const copies = []
    try {
      globalThis.fetch = async (_, opts) => {
        const { to, subject, headers } = JSON.parse(opts.body)
        if (/Booking confirmed/.test(subject)) {
          assert.equal(to.length, 1)
          copies.push([to[0].email, headers.idempotencyKey])
          if (to[0].email === failed && copies.length <= 2)
            return new Response('{}', { status: 429 })
        }
        return Response.json({ messageId: 'accepted' }, { status: 201 })
      }
      const { id } = await anon('book', b)
      assert.equal(copies.length, 0)
      const result = await approve(owner, id)
      assert.equal(result.status, 'Confirmed')
      assert.equal(result.emailed, staffFailure)
      assert.equal(result.staffEmailed, !staffFailure)
      assert.equal((await anon('receipt', { id })).emailQueued, !staffFailure)
      const { messages } = await owner('board')
      assert.deepEqual(
        messages.map((m) => m.recipient),
        [failed],
      )
      await owner('retry', { id: messages[0].id })
      assert.deepEqual(
        copies.map(([to]) => to),
        [p.email, env.CTRL_ALERTS, failed],
      )
      assert.equal(copies[2][1], messages[0].id)
      assert.equal((await anon('receipt', { id })).emailQueued, false)
      assert.equal((await owner('board')).messages.length, 0)
    } finally {
      globalThis.fetch = original
    }
  }
})
test('one confirmation when customer and staff share an inbox', async () => {
  const { env, owner, anon } = await setup()
  env.CTRL_ALERTS = p.email.toUpperCase()
  const { id } = await anon('book', b)
  await approve(owner, id)
  const { messages } = await owner('board')
  assert.equal(messages.length, 1)
  assert.match(messages[0].subject, /Booking confirmed/)
})
test('new tariffs share hardware and enforce alternative full-day extras', async () => {
  const { anon } = await setup()
  const day = '2099-01-05'
  const gta = { ...ps, key: 'gta' },
    foot = { ...ps, key: 'foot', duration: 15 },
    chair = { ...ps, key: 'chair', duration: 20 },
    desk = { ...ps, key: 'desk', duration: 600 },
    pool = { ...ps, key: 'pool', duration: 30 }
  const slots = (...items) => anon('slots', { day, items })
  for (const [item, happy, standard] of [
    [gta, 199, 249],
    [foot, 49, 69],
    [pool, 199, 299],
    [{ ...pool, duration: 60 }, 398, 598],
  ]) {
    const { prices } = await slots(item)
    assert.equal(prices[720], happy)
    assert.equal(prices[1020], standard)
  }
  assert.equal((await slots(desk, chair)).prices[720], 548)
  assert.equal((await slots(desk, foot)).prices[720], 498)
  await assert.rejects(slots(desk, chair, foot), /either/)
  await assert.rejects(slots(ps, gta))
  await anon('book', { ...b, day, items: [gta], price: 199 })
  assert.equal((await slots(ps)).slots.includes(720), false)
  assert.equal((await slots(ps)).slots.includes(780), true)
})
test('members appear once and redemption starts at midnight IST for café only', async () => {
  const { owner, fan, db } = await setup()
  const profile = { ...p, age: 12, category: 'Student', games: 'Tekken' }
  await fan('profile', profile)
  await fan('profile', profile)
  assert.equal((await owner('changes')).memberCount, 1)
  assert.equal((await owner('board')).members[0].name, p.name)
  const midnight = Date.parse(today() + 'T00:00:00+05:30')
  for (const t of [midnight - 1, midnight])
    await db.query(
      "insert into ctrl.ledger values ($1,'member',10,'Test','staff',$2)",
      [String(t), new Date(t).toISOString()],
    )
  assert.equal((await fan('account')).available, 10)
  await assert.rejects(
    fan('claim', { category: 'Gaming', credit: 1 }),
    /Café only/,
  )
  await assert.rejects(
    fan('claim', { category: 'Café', credit: 3 }),
    /multiples/,
  )
  await assert.rejects(
    fan('claim', { category: 'Café', credit: 22 }),
    /eligible/,
  )
  const hold = await fan('claim', { category: 'Café', credit: 20 })
  assert.equal((await fan('account')).held, 10)
  assert.equal((await fan('account')).available, 0)
  await owner('cafe', {
    phone: p.phone,
    price: 120,
    paid: 100,
    receipt: 'TEST12',
    claim: hold.id,
  })
  assert.equal((await fan('account')).available, 0)
})

test('only one staff decision succeeds and a declined request releases its whole hold', async () => {
  const { anon, owner, db } = await setup()
  const request = { ...b, attempt: crypto.randomUUID() }
  const { id } = await anon('book', request)
  assert(!(await anon('slots', b)).slots.includes(b.start))
  const actions = await Promise.allSettled([
    owner('status', { id, rev: 1, status: 'Declined' }),
    approve(owner, id),
  ])
  assert.equal(actions.filter((r) => r.status === 'fulfilled').length, 1)
  const receipt = await anon('receipt', { id })
  assert.equal(receipt.status, 'Declined')
  assert.equal((await anon('book', request)).status, 'Declined')
  assert((await anon('slots', b)).slots.includes(b.start))
  const outbox = await db.query(
    "select * from ctrl.outbox where state='queued'",
  )
  assert.equal(outbox.rows.length, 1)
  assert.equal(outbox.rows[0].recipient, p.email)
  assert.match(outbox.rows[0].subject, /declined/i)
  assert.doesNotMatch(outbox.rows[0].body, /payable|booking confirmed/i)
  const fresh = await anon('book', b)
  await approve(owner, fresh.id)
  assert(!(await anon('slots', b)).slots.includes(b.start))
  await owner('status', { id: fresh.id, rev: 2, status: 'Cancelled' })
  assert((await anon('slots', b)).slots.includes(b.start))
})
