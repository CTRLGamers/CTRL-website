import { settle, wallet, passBalance, lookupPass } from './counter.mjs'
import {
  OPEN,
  resource,
  recovery,
  rupeesPerCoin,
  fullDay,
  first,
  today,
  ist,
  groups,
  group,
  rate,
  happy,
  prices,
  tasks,
  configKeys,
  defaultCfg,
  itemText,
  clock,
  money,
  dateLabel,
  address,
  maps,
} from './catalog.mjs'
export class Issue extends Error {
  constructor(msg, code = 400) {
    super(msg)
    this.status = code
  }
}
export function must(
  ok,
  msg = 'Please check the details and try again.',
  code,
) {
  if (!ok) throw new Issue(msg, code)
}
const clean = (s, max = 120) =>
  String(s ?? '')
    .trim()
    .replace(/[\u0000-\u001f]/g, ' ')
    .slice(0, max)
const uuid = () => crypto.randomUUID()
export const isOwner = (env, user) =>
  !!(
    env.CTRL_OWNER &&
    user?.email &&
    user.email.toLowerCase() === env.CTRL_OWNER.trim().toLowerCase()
  )
export async function settings(env) {
  const rows = env.all
    ? await env.all('select * from settings')
    : await env.DB.transaction((db) => db.all('select * from settings'))
  const settings = Object.fromEntries(
    rows.map((r) => [r.key, JSON.parse(r.value)]),
  )
  return {
    cfg: {
      ...defaultCfg,
      ...settings.content,
      rates: settings.content?.rates?.proHappy
        ? { ...defaultCfg.rates, ...settings.content.rates }
        : { ...defaultCfg.rates },
      menu: settings.content?.menu?.startsWith('Coffee | 70')
        ? defaultCfg.menu
        : settings.content?.menu || defaultCfg.menu,
      images: settings.images || {},
    },
    staff: settings.staff || [],
    alerts: settings.alerts || env.CTRL_ALERTS || 'ctrl.sarjapura@gmail.com',
  }
}
export const numPhone = (s) => {
  let n = String(s)
    .replace(/[()\s-]/g, '')
    .replace(/^(?:\+?91|0)(?=\d{10}$)/, '')
  must(/^[6-9]\d{9}$/.test(n), 'Enter a valid 10-digit Indian mobile number.')
  return '+91' + n
}
const emailOk = (s) => /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(s)
function identity(b) {
  const name = clean(b.name, 80),
    phone = numPhone(b.phone),
    email = clean(b.email, 180).toLowerCase()
  must(
    name.length >= 2 && emailOk(email),
    'Enter your full name and a valid email address.',
  )
  return { name, phone, email }
}
function inventory(items, cfg, day, start) {
  must(
    Array.isArray(items) && items.length > 0 && items.length <= groups.length,
    'Pick at least one station.',
  )
  must(
    !fullDay(items) || items.filter((i) => recovery(i.key)).length <= 1,
    'Choose either a foot massage or a chair massage with your full-day pass.',
  )
  const seen = new Set()
  return items.map(({ key, qty, duration, bundle }) => {
    const g = group(key)
    must(
      g &&
        !seen.has(resource(key)) &&
        g[3].includes(duration) &&
        Number.isInteger(qty) &&
        qty >= 1 &&
        qty <= g[2],
      'Check station quantities and durations.',
    )
    seen.add(resource(key))
    must(
      !bundle || (bundle === true && key === 'pro' && duration === 180),
      'Choose the three-hour Pro PC bundle.',
    )
    return {
      key,
      qty,
      duration,
      bundle: !!bundle,
      price: rate(cfg, key, duration, day, start, items) * qty,
    }
  })
}
function dateCheck(day) {
  must(
    typeof day === 'string' &&
      /^\d{4}-\d\d-\d\d$/.test(day) &&
      Number.isFinite(Date.parse(day)) &&
      new Date(day).toISOString().slice(0, 10) === day &&
      day >= first(),
    'Select a valid date on or after ' + dateLabel(first()) + '.',
  )
}
export function times(day, items, busy, now = ist()) {
  const used = new Set(busy.map((r) => r.unit + '/' + r.tick))
  const open = day === OPEN ? 720 : 600,
    after =
      day === now.slice(0, 10)
        ? +now.slice(11, 13) * 60 +
          +now.slice(14, 16) +
          (+now.slice(17, 19) > 0 ? 1 : 0)
        : 0
  let slots = []
  for (let start = open; start < 1440; start += 15) {
    if (start < after) continue
    const requests = []
    let ok = true
    for (const i of items) {
      const end = i.duration ? start + i.duration : 1440,
        begin = i.duration ? start : open
      if (
        end > 1440 ||
        ((i.bundle || (i.key === 'desk' && i.duration === 240)) &&
          !happy(day, start))
      ) {
        ok = false
        break
      }
      let n = 0
      for (let a = 1; a <= group(i.key)[2] && n < i.qty; a++) {
        const unit = resource(i.key) + a,
          ticks = []
        for (let t = begin; t < end; t += 15) ticks.push([unit, t])
        if (ticks.every(([u, t]) => !used.has(u + '/' + t))) {
          requests.push(...ticks)
          n++
        }
      }
      if (n !== i.qty) {
        ok = false
        break
      }
    }
    if (ok) slots.push({ start, requests })
  }
  return slots
}
export const mailReady = (env) =>
  !!(env.CTRL_FROM && (env.BREVO_API_KEY || env.RESEND_API_KEY))

export async function deliver(env, item) {
  if (!mailReady(env)) return false
  try {
    const brevo = !!env.BREVO_API_KEY
    const r = await fetch(
      brevo
        ? 'https://api.brevo.com/v3/smtp/email'
        : 'https://api.resend.com/emails',
      {
        redirect: 'error',
        method: 'POST',
        headers: brevo
          ? {
              'Content-Type': 'application/json',
              'api-key': env.BREVO_API_KEY,
            }
          : {
              'Content-Type': 'application/json',
              Authorization: 'Bearer ' + env.RESEND_API_KEY,
              'Idempotency-Key': item.id,
            },
        body: JSON.stringify(
          brevo
            ? {
                sender: { name: 'CTRL Sarjapura', email: env.CTRL_FROM },
                replyTo: { email: env.CTRL_FROM },
                to: [{ email: item.recipient }],
                subject: item.subject,
                textContent: item.body,
                headers: { idempotencyKey: item.id },
              }
            : {
                from: env.CTRL_FROM,
                to: [item.recipient],
                subject: item.subject,
                text: item.body,
              },
        ),
        signal: AbortSignal.timeout(6000),
      },
    )
    if (r.ok && (!brevo || (await r.json()).messageId)) {
      await env.DB.transaction((db) =>
        db.all("UPDATE outbox SET state='sent' WHERE id=?", item.id),
      )
      return true
    }
  } catch {}
  return false
}
function bookingMail(r, updated = false) {
  const pending = r.status === 'Pending'
  const declined = r.status === 'Declined'
  const label = pending
    ? 'Booking request received'
    : declined
      ? 'Booking request declined'
      : updated
        ? 'Updated booking'
        : 'Booking confirmed'
  const subject = 'CTRL • ' + label + ' ' + r.id
  const body = [
    subject,
    r.name,
    itemText(r.items),
    dateLabel(r.day) + ' at ' + clock(r.start) + ' IST',
    pending
      ? 'Estimated total ' + money(r.price)
      : declined
        ? 'No payment is due.'
        : money(r.price) + ' payable at the counter',
    ...(pending
      ? [
          'Please wait for staff approval before visiting. This request is not a confirmed booking.',
        ]
      : declined
        ? [
            'We cannot accommodate this request. Please choose another time or call the lounge.',
          ]
        : [address, maps]),
    'Check status: https://ctrlsarjapura.com/confirmation#' + r.id,
    'Questions? +91 99999 12509',
  ].join('\n')
  return { id: uuid(), recipient: r.email, subject, body }
}

// Keep customer and lounge messages independent so either can be retried.
function bookingNotices(r, alerts, updated = false) {
  const guest = bookingMail(r, updated)
  if (r.status === 'Declined') return [guest]
  const pending = r.status === 'Pending'
  if (!pending && alerts.trim().toLowerCase() === r.email.toLowerCase())
    return [guest]
  const staff = {
    id: uuid(),
    recipient: alerts,
    subject: pending ? 'CTRL • Approval required ' + r.id : guest.subject,
    body: pending
      ? [
          'New booking request · ' + r.id,
          r.name + ' · ' + r.phone + ' · ' + r.source,
          itemText(r.items),
          dateLabel(r.day) + ' at ' + clock(r.start) + ' IST',
          money(r.price),
          'Approve or decline under Bookings at https://ctrlsarjapura.com/staff',
        ].join('\n')
      : guest.body + '\n' + r.phone + ' • ' + r.source,
  }
  return [guest, staff]
}

const serialized = (r) => ({ ...r, items: JSON.parse(r.items) })
export async function action(env, user, b) {
  const result = await env.DB.transaction((db) => inside(db, env, user, b))
  if (!result._notifications) return result
  const [emailed, staffCopy] = await Promise.all(
    result._notifications.map((m) => deliver(env, m)),
  )
  if (b.action === 'retry')
    must(emailed, 'Check the sender settings before retrying.')
  delete result._notifications
  // When both recipients are the same, a single confirmation covers both.
  if (result.status === 'Confirmed') result.staffEmailed = staffCopy ?? emailed
  return { ...result, emailed }
}
async function inside(db, env, user, b) {
  const { stmt, one, all } = db
  const { cfg, staff, alerts } = await settings({ ...env, all }),
    uid = user?.userId || '',
    owner = isOwner(env, user),
    admin = owner || !!(user?.email && staff.includes(user.email.toLowerCase()))
  const now = new Date().toISOString(),
    a = b.action
  const staffOnly = () => must(admin, 'Staff access required.', 403)
  const signed = () => must(uid, 'Sign in to open your profile.', 401)
  const guard = (k) =>
    stmt('INSERT INTO versions(key,actor,created) VALUES(?,?,?)', k, uid, now)
  const retireNotices = (id) =>
    stmt(
      "UPDATE outbox SET state='superseded' WHERE state='queued' AND subject LIKE ?",
      '% ' + id,
    )
  const queue = (m) =>
    stmt(
      "INSERT INTO outbox(id,recipient,subject,body,state,created) VALUES(?,?,?,?,'queued',?)",
      m.id,
      m.recipient,
      m.subject,
      m.body,
      now,
    )
  const update = (k, v) =>
    stmt(
      'INSERT INTO settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
      k,
      JSON.stringify(v),
    )
  const intake = (p, source, station = '', visit = '') => {
    const ok = b.consent === true ? 1 : 0
    return [
      stmt(
        'INSERT INTO contacts(phone,name,email,consent,updated) VALUES(?,?,?,?,?) ON CONFLICT(phone) DO UPDATE SET name=excluded.name,email=excluded.email,consent=CASE WHEN contacts.consent=-1 THEN -1 ELSE GREATEST(contacts.consent,excluded.consent) END,updated=excluded.updated',
        p.phone,
        p.name,
        p.email,
        ok,
        now,
      ),
      stmt(
        'INSERT INTO intake(id,phone,source,choice,created,station,visit) VALUES(?,?,?,?,?,?,?)',
        uuid(),
        p.phone,
        source,
        ok,
        now,
        station,
        visit,
      ),
    ]
  }
  if (a === 'signup') {
    const p = identity(b)
    must(['Offer', 'Tournament'].includes(b.event))
    await db.batch([
      stmt(
        'INSERT INTO signups(phone,event,name,email,created) VALUES(?,?,?,?,?)',
        p.phone,
        b.event,
        p.name,
        p.email,
        now,
      ),
      ...intake(p, b.event),
    ])
    return { ok: true }
  }
  if (a === 'optout') {
    const n = numPhone(b.phone)
    await db.batch([
      stmt(
        "INSERT INTO contacts(phone,name,email,consent,updated) VALUES(?,'','',-1,?) ON CONFLICT(phone) DO UPDATE SET consent=-1,updated=excluded.updated",
        n,
        now,
      ),
      stmt(
        "INSERT INTO intake(id,phone,source,choice,created,station,visit) VALUES(?,?,'Opt-out',-1,?,'','')",
        uuid(),
        n,
        now,
      ),
    ])
    return { ok: true }
  }
  if (a === 'slots' || a === 'book') {
    if (b.requireAccount)
      must(uid, 'Your session expired. Sign in again before booking.', 401)
    const { day } = b
    dateCheck(day)
    const items = inventory(b.items, cfg, day, b.start)
    let prior = null
    if (b.edit) {
      staffOnly()
      prior = await one(
        "SELECT * FROM bookings WHERE id=? AND status='Confirmed' FOR UPDATE",
        clean(b.edit),
      )
      must(
        prior && prior.rev === b.rev,
        'Booking changed. Refresh the calendar.',
        409,
      )
    }
    // A retry after a lost response must not reserve another free PC.
    let attempt
    if (a === 'book' && !prior && b.attempt) {
      must(typeof b.attempt === 'string' && /^[a-f0-9-]{36}$/i.test(b.attempt))
      attempt = 'booking:' + b.attempt
      await one('SELECT pg_advisory_xact_lock(hashtext(?))', attempt)
      const previous = await one(
        'SELECT id,price,day,start,items,status FROM bookings WHERE id=(SELECT actor FROM versions WHERE key=?)',
        attempt,
      )
      if (previous) return serialized(previous)
    }
    const occupied = await all(
      'SELECT unit,tick FROM occupancy WHERE day=? AND booking<>?',
      day,
      prior?.id || '',
    )
    const open = times(day, items, occupied),
      price = items.reduce((s, i) => s + i.price, 0)
    if (a === 'slots')
      return {
        slots: open.map((s) => s.start),
        price,
        rates: cfg.rates,
        prices: Object.fromEntries(
          open.map(({ start }) => [
            start,
            items.reduce(
              (sum, i) =>
                sum + i.qty * rate(cfg, i.key, i.duration, day, start, items),
              0,
            ),
          ]),
        ),
      }
    const p = identity(b),
      chosen = open.find((s) => s.start === b.start)
    must(chosen, 'That time is no longer available. Choose another slot.', 409)
    must(
      price === b.price,
      'Rates changed. Refresh to view current prices.',
      409,
    )
    const source =
      prior?.source ||
      (admin && ['Walk-in', 'Phone'].includes(b.source) ? b.source : 'Website')
    const id =
        prior?.id ||
        'CTRL-' + uuid().replaceAll('-', '').slice(0, 20).toUpperCase(),
      rev = (prior?.rev || 0) + 1
    const actor = prior ? prior.uid : source === 'Website' ? uid : ''
    if (actor && source === 'Website' && !prior) {
      const profile = await one(
        'select email,phone from members where uid=?',
        actor,
      )
      must(
        !profile || (p.phone === profile.phone && p.email === profile.email),
        'Use your registered email and phone to book with this membership.',
      )
    }
    const desk = items.find((i) => i.key === 'desk')
    if (desk) {
      await one('select pg_advisory_xact_lock(hashtext(?))', 'desk:' + day)
      const visits = await all(
        "select items from bookings where day=? and status NOT IN ('Cancelled','Declined') and id<>? and (phone=? or (uid<>'' and uid=?))",
        day,
        prior?.id || '',
        p.phone,
        actor,
      )
      const reserved = visits.reduce(
        (sum, row) =>
          sum +
          (JSON.parse(row.items).find((i) => i.key === 'desk')?.duration || 0),
        0,
      )
      must(
        reserved + desk.duration <= 600,
        'Co-working is limited to 10 hours per day, including your other bookings.',
      )
    }
    const summary = itemText(items)
    // Only a verified staff member can create a phone/walk-in booking or edit a confirmed one.
    const status = !prior && source === 'Website' ? 'Pending' : 'Confirmed'
    const mails = bookingNotices(
      { ...p, items, status, day, start: b.start, id, price, source },
      alerts,
      !!prior,
    )
    const writes = prior
      ? [
          guard(id + ':' + prior.rev),
          retireNotices(id),
          stmt('DELETE FROM occupancy WHERE booking=?', id),
          stmt('DELETE FROM bookings WHERE id=?', id),
        ]
      : []
    if (attempt)
      writes.push(
        stmt(
          'insert into versions(key,actor,created) values(?,?,?)',
          attempt,
          id,
          now,
        ),
      )
    writes.push(
      stmt(
        'INSERT INTO bookings(id,uid,name,phone,email,day,start,items,price,source,status,rev,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',
        id,
        actor,
        p.name,
        p.phone,
        p.email,
        day,
        b.start,
        JSON.stringify(items),
        price,
        source,
        status,
        rev,
        now,
      ),
      // Bind as text so postgres.js won't JSON-encode the serialized array twice.
      stmt(
        'INSERT INTO occupancy(day,unit,tick,booking) SELECT ?,value->>0,(value->>1)::int,? FROM jsonb_array_elements(?::text::jsonb)',
        day,
        id,
        JSON.stringify(chosen.requests),
      ),
      ...intake(p, prior ? 'Rescheduled' : source, summary, day),
      ...mails.map(queue),
    )
    // A capacity collision rolls back the whole group, including any previous reservation edits.
    await db.batch(writes)

    return {
      id,
      price,
      day,
      start: b.start,
      items,
      _notifications: mails,
      status,
    }
  }
  if (a === 'receipt') {
    const r = await one(
      `SELECT id,bookings.price,day,start,items,status,paid,credit,
         EXISTS (SELECT 1 FROM outbox o
                 WHERE o.state='queued' AND o.recipient=bookings.email
                   AND o.subject LIKE '% ' || bookings.id
                   AND o.subject NOT LIKE 'CTRL • Approval required %') AS "emailQueued"
       FROM bookings left join payments on receipt=bookings.id WHERE id=?`,
      clean(b.id),
    )
    must(r, 'Booking not found.', 404)
    const result = serialized(r)
    if (fullDay(result.items) && r.status === 'Completed')
      result.passRemaining = r.day === today() ? await passBalance(db, r.id) : 0
    return result
  }
  if (a === 'profile') {
    signed()
    const p = identity({ ...b, email: user.email }),
      age = Number(b.age)
    must(
      Number.isInteger(age) &&
        age >= 1 &&
        age <= 110 &&
        ['Student', 'Working professional'].includes(b.category),
      'Check age and category.',
    )
    const profile = {
      age,
      category: b.category,
      location: clean(b.location),
      stay: clean(b.stay),
      games: clean(b.games, 350),
      influencer: !!b.influencer,
    }
    must(profile.games, 'Tell us which games interest you.')
    for (const k of ['instagram', 'youtube', 'linkedin']) {
      const v = clean(b[k], 250)
      if (v)
        must(
          /^https?:\/\/[^\s]+$/i.test(v),
          'Use full profile links beginning with https://',
        )
      if (k !== 'linkedin' && profile.influencer)
        must(v, 'Please add both creator profiles.')
      profile[k] = v
    }
    await one('SELECT pg_advisory_xact_lock(hashtext(?))', uid)
    const prev = await one('SELECT phone,email FROM members WHERE uid=?', uid)
    must(
      !prev || (prev.phone === p.phone && prev.email === p.email),
      'Ask staff for help changing your registered number.',
    )
    await db.batch([
      stmt(
        'INSERT INTO members(uid,name,email,phone,profile,created) VALUES(?,?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET name=excluded.name,profile=excluded.profile',
        uid,
        p.name,
        p.email,
        p.phone,
        JSON.stringify(profile),
        now,
      ),
      ...intake(p, 'Registration'),
    ])
    return { ok: true }
  }
  if (a === 'account') {
    signed()
    const member = await one('SELECT * FROM members WHERE uid=?', uid)
    return {
      member: member ? { ...member, ...JSON.parse(member.profile) } : null,
      ...(await wallet(db, uid)),
      ledger: await all(
        'SELECT delta,reason,created FROM ledger WHERE uid=? ORDER BY created DESC LIMIT 100',
        uid,
      ),
      claims: await all(
        "SELECT id,category,status,detail,value,created FROM claims WHERE uid=? ORDER BY (status='Pending') DESC,created DESC LIMIT 60",
        uid,
      ),
      bookings: (
        await all(
          'SELECT id,day,start,price,status,items FROM bookings WHERE uid=? ORDER BY day DESC,start DESC LIMIT 60',
          uid,
        )
      ).map(serialized),
    }
  }
  if (a === 'release') {
    signed()
    must(
      await one(
        "update claims set status='Withdrawn',actor=? where id=? and uid=? and status='Pending' and value<0 returning id",
        uid,
        b.id,
        uid,
      ),
      'Request already handled.',
      409,
    )
    return { ok: true }
  }
  if (a === 'claim') {
    signed()
    const w = await wallet(db, uid, true)
    let detail = clean(b.detail, 700),
      value = 0,
      category = b.category
    must(category !== 'Gaming', 'Redeem CTRL Coins at Coco Café only.')
    if (category === 'Café') {
      must(
        Number.isInteger(b.credit) &&
          b.credit > 0 &&
          b.credit <= 100000 &&
          b.credit % rupeesPerCoin === 0,
        'Enter credit in multiples of ₹' + rupeesPerCoin + '.',
      )
      value = -b.credit / rupeesPerCoin
      detail = money(b.credit) + ' counter credit'
      must(
        w.available >= -value,
        'Not enough eligible coins. New coins unlock tomorrow in Bengaluru.',
      )
      must(
        !(await one(
          "select id from claims where uid=? and value<0 and status='Pending'",
          uid,
        )),
        'Use or release your pending credit first.',
      )
    } else {
      must(
        tasks.includes(category) && detail.length >= 5,
        'Add some details for the lounge team.',
      )
      value = tasks.indexOf(category) < 3 ? cfg.feedback : cfg.social
      await guard('task:' + uid + ':' + today() + ':' + category).run()
    }
    const id = uuid().replaceAll('-', '').slice(0, 12).toUpperCase()
    await all(
      "INSERT INTO claims(id,uid,category,detail,value,status,created,actor) values(?,?,?,?,?,'Pending',?,'')",
      id,
      uid,
      category,
      detail,
      value,
      now,
    )
    return { id }
  }
  staffOnly()
  if (a === 'changes') {
    return {
      memberCount: Number((await one('select count(*) n from members')).n),
      latest: await all(
        'SELECT id,day,start,updated,rev,status FROM bookings ORDER BY updated DESC LIMIT 30',
      ),
      lastPayment: (await one('select max(created) as at_time from payments'))
        .at_time,
      pending: (
        await one("SELECT COUNT(*) n FROM claims WHERE status='Pending'")
      ).n,
    }
  }
  if (a === 'board') {
    const fields =
      "SELECT b.*, (SELECT string_agg(DISTINCT unit,',') FROM occupancy WHERE booking=b.id) AS units FROM bookings b "
    const bookings = (
      await all(
        fields +
          (b.date ? 'WHERE b.day=? ' : '') +
          "ORDER BY (b.status='Pending') DESC,b.updated DESC " +
          (b.date ? '' : 'LIMIT 500'),
        ...(b.date ? [clean(b.date, 10)] : []),
      )
    ).map(serialized)
    const [contacts, claims, members, events, messages] = await Promise.all([
      all(
        "SELECT c.*, (SELECT string_agg(DISTINCT source,',') FROM intake WHERE phone=c.phone) sources, (SELECT MAX(created) FROM intake WHERE phone=c.phone AND choice=1) opted,(SELECT string_agg(DISTINCT station,',') FROM intake WHERE phone=c.phone AND station<>'') stations,(SELECT MAX(day) FROM bookings WHERE phone=c.phone AND status NOT IN ('Cancelled','Declined')) visit FROM contacts c WHERE c.name<>'' ORDER BY updated DESC",
      ),
      all(
        "SELECT c.*,m.name,m.phone FROM claims c JOIN members m ON c.uid=m.uid ORDER BY (c.status='Pending') DESC,c.created DESC LIMIT 500",
      ),
      all(
        'SELECT m.*,(SELECT COALESCE(SUM(delta),0) FROM ledger WHERE uid=m.uid) balance FROM members m ORDER BY created DESC',
      ),
      all('SELECT * FROM signups ORDER BY created DESC'),
      all(
        "SELECT id,recipient,subject,state,created FROM outbox WHERE state='queued' ORDER BY created DESC LIMIT 100",
      ),
    ])
    const payments = await all(
      "select p.receipt,channel,paid,price,credit,bonus,created,r.booking as pass_id,coalesce(r.amount,0) as pass_credit from payments p left join pass_redemptions r on r.receipt=p.receipt where to_char(created::timestamptz at time zone 'Asia/Kolkata','YYYY-MM-DD')=? order by created desc",
      b.date || today(),
    )
    return {
      payments,
      bookings,
      contacts,
      claims,
      members,
      events,
      messages,
      mailReady: mailReady(env),
      staff: owner ? staff : [],
      alerts: owner ? alerts : '',
    }
  }
  if (a === 'retry') {
    const mail = await one(
      "SELECT * FROM outbox WHERE id=? AND state='queued'",
      clean(b.id),
    )
    must(mail, 'No pending message.')
    return { ok: true, _notifications: [mail] }
  }
  if (a === 'review') {
    const r = await one(
      "SELECT * FROM claims WHERE id=? AND status='Pending' FOR UPDATE",
      clean(b.id),
    )
    must(r, 'This request has already been resolved.', 409)
    must(
      !b.approve || r.value >= 0,
      'Apply credits with the matching bill at checkout.',
    )
    if (b.approve === true && r.value > 0)
      await all(
        'insert into ledger(id,uid,delta,reason,actor,created) values(?,?,?,?,?,?)',
        'task:' + r.id,
        r.uid,
        r.value,
        r.category,
        uid,
        now,
      )
    await all(
      'UPDATE claims SET status=?,actor=? WHERE id=?',
      b.approve === true ? 'Approved' : 'Declined',
      uid,
      r.id,
    )
    return { ok: true }
  }
  if (a === 'pass') {
    const { id, name, remaining } = await lookupPass(db, b.passId)
    return { id, name, remaining }
  }
  if (a === 'cafe' || (a === 'status' && b.status === 'Completed'))
    return settle(db, b, uid, now, cfg)
  if (a === 'status') {
    const r = await one(
      "SELECT * FROM bookings WHERE id=? AND status IN ('Pending','Confirmed') FOR UPDATE",
      clean(b.id),
    )
    const review = r?.status === 'Pending'
    must(
      r &&
        r.rev === b.rev &&
        (review
          ? ['Confirmed', 'Declined'].includes(b.status)
          : b.status === 'Cancelled'),
      'Refresh the booking list before making changes.',
      409,
    )
    const notices = review
      ? bookingNotices({ ...serialized(r), status: b.status }, alerts)
      : []
    await db.batch([
      guard(r.id + ':' + r.rev),
      retireNotices(r.id),
      stmt(
        'UPDATE bookings SET status=?,rev=rev+1,updated=? WHERE id=?',
        b.status,
        now,
        r.id,
      ),
      ...(b.status === 'Confirmed'
        ? []
        : [stmt('DELETE FROM occupancy WHERE booking=?', r.id)]),
      ...notices.map(queue),
    ])
    return {
      ok: true,
      status: b.status,
      ...(review ? { _notifications: notices } : {}),
    }
  }
  if (a === 'content') {
    must(owner, 'Owner access required.', 403)
    const content = {}
    for (const [k, v] of Object.entries(defaultCfg)) {
      const val =
        k === 'repeatVisit' && b.cfg[k] === undefined
          ? cfg.repeatVisit
          : b.cfg[k]
      if (k === 'images') continue
      if (k === 'menu')
        must(
          typeof val === 'string' &&
            val
              .split('\n')
              .filter((line) => line.trim())
              .every((line) => /^[^|]+\|\s*\d{1,5}\s*$/.test(line)),
          'Use one café item per line, such as Coffee | 70.',
        )
      if (k === 'demo') {
        content.demo = val === true
        continue
      }
      if (k === 'rates') {
        content.rates = {}
        for (const key of prices) {
          must(
            Number.isInteger(val[key]) && val[key] > 0 && val[key] <= 99999,
            'Check all station rates.',
          )
          content.rates[key] = val[key]
        }
      } else if (configKeys.includes(k)) {
        must(
          Number.isInteger(val) && val >= 0 && val < 100000,
          'Use valid whole coin amounts.',
        )
        content[k] = val
      } else {
        must(
          typeof val === 'string' && val.trim() && val.length <= 3500,
          'Fill in all content fields (up to 3,500 characters).',
        )
        content[k] = val.trim()
      }
    }
    const people = String(b.staff || '')
      .toLowerCase()
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    must(
      people.every(emailOk) && emailOk(b.alerts),
      'Check the email addresses.',
    )
    await db.batch([
      update('content', content),
      update('staff', people),
      update('alerts', clean(b.alerts, 180)),
    ])
    return { ok: true }
  }
  throw new Issue('Unknown action.', 404)
}
