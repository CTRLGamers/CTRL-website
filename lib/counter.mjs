import {
  rupeesPerCoin,
  today,
  ist,
  money,
  earn,
  fullDay,
  passValue,
} from './catalog.mjs'
import { must, numPhone } from './core.mjs'

export async function wallet(db, uid, lock = false) {
  if (lock)
    must(
      await db.one('select uid from members where uid=? for update', uid),
      'Complete your profile first.',
    )
  const { balance, held, locked } = await db.one(
    `select
  coalesce((select sum(delta) from ledger where uid=?),0)::int as balance,
  coalesce((select sum(delta) from ledger where uid=? and delta>0 and (created::timestamptz at time zone 'Asia/Kolkata')::date >= ?::date),0)::int as locked,
  coalesce((select sum(-value) from claims where uid=? and status='Pending' and value<0),0)::int as held`,
    uid,
    uid,
    today(),
    uid,
  )
  return { balance, held, locked, available: balance - held - locked }
}

export async function passBalance(db, id) {
  const row = await db.one(
    'select coalesce(sum(amount),0)::int as spent from pass_redemptions where booking=?',
    id,
  )
  return passValue - row.spent
}

export async function lookupPass(db, ref) {
  const id = String(ref || '')
    .trim()
    .toUpperCase()
  const pass = await db.one(
    'select id,day,items,status,name,phone,uid from bookings where id=? for update',
    id,
  )
  must(
    pass && fullDay(JSON.parse(pass.items)),
    'Check the full-day booking ID.',
  )
  must(pass.day === today(), 'The café credit is valid on the visit date only.')
  must(
    pass.status === 'Completed',
    'Collect payment for the full-day pass first.',
  )
  const remaining = await passBalance(db, id)
  must(remaining > 0, 'The café credit has already been used.')
  return { id, remaining, name: pass.name, phone: pass.phone, uid: pass.uid }
}

// This function runs entirely within one database transaction. The receipt, hold,
// coin debit, earnings and booking status either all commit or all roll back.
export async function settle(db, b, actor, now, cfg) {
  const cafe = b.action === 'cafe'
  let price, receipt, member, pass, visitDay
  if (cafe) {
    price = b.price
    must(
      Number.isInteger(price) && price > 0 && price <= 100000,
      'Enter the full café bill in rupees.',
    )
    must(
      typeof b.receipt === 'string' && /^[a-z0-9_-]{2,48}$/i.test(b.receipt),
      'Enter a unique café receipt number.',
    )
    if (b.passId) pass = await lookupPass(db, b.passId)
    receipt = 'CAFE-' + b.receipt.toUpperCase()
    if (b.phone)
      member = await db.one(
        'select uid from members where phone=?',
        numPhone(b.phone),
      )
    must(
      !b.phone || member,
      'No membership for this mobile. Confirm the number or leave it blank for guests.',
    )
  } else {
    const r = await db.one(
      "select * from bookings where id=? and status='Confirmed' for update",
      b.id,
    )
    must(
      r && r.rev === b.rev,
      'This booking has changed. Refresh the schedule.',
      409,
    )
    const current = ist()
    must(
      r.day < today() ||
        (r.day === today() &&
          r.start <=
            Number(current.slice(11, 13)) * 60 + Number(current.slice(14, 16))),
      'Take payment once the visit starts.',
    )
    visitDay = r.day
    receipt = r.id
    price = r.price
    member = r.uid
      ? await db.one('select uid from members where uid=?', r.uid)
      : await db.one(
          'select uid from members where phone=? and email=?',
          r.phone,
          r.email,
        )
  }
  const uid = member?.uid,
    channel = cafe ? 'Café' : 'Gaming'
  if (pass && member)
    must(
      pass.uid ? pass.uid === uid : pass.phone === numPhone(b.phone),
      'Use the pass holder’s membership for this sale.',
    )
  const passCredit = pass ? Math.min(price, pass.remaining) : 0
  let credit = passCredit
  if (uid) await wallet(db, uid, true)
  if (b.claim) {
    must(cafe, 'Redeem CTRL Coins at Coco Café only.')
    must(!!uid, 'Member details must match the booking or café sale.')
    const claim = await db.one(
      "select * from claims where id=? and uid=? and value<0 and status='Pending' for update",
      String(b.claim).trim().toUpperCase(),
      uid,
    )
    must(
      claim && claim.category === channel,
      'Check the member, credit type and request ID.',
    )
    const amount = -claim.value * rupeesPerCoin
    must(
      claim.detail === money(amount) + ' counter credit',
      'Credit rate changed. Release the request and reserve again.',
    )
    credit += amount
    must(
      Number.isInteger(credit) && credit <= price,
      'Credit exceeds this bill. Ask for a smaller request.',
    )
    must((await wallet(db, uid)).available >= 0, 'Insufficient balance.')
    await db.all(
      "update claims set status='Approved',actor=? where id=?",
      actor,
      claim.id,
    )
    await db.all(
      'insert into ledger(id,uid,delta,reason,actor,created) values(?,?,?,?,?,?)',
      'credit:' + claim.id,
      uid,
      claim.value,
      channel + ' credit · ' + receipt,
      actor,
      now,
    )
  }
  const paid = price - credit
  let extra = 0
  // The member row is locked above. Split bills cannot trigger an extra award.
  if (uid && !cafe && cfg.repeatVisit && paid > 0) {
    const visits = await db.one(
      `select count(*) filter(where b.day < ?) as earlier,
         count(*) filter(where b.day = ?) as same
       from bookings b join payments p on p.receipt=b.id
       where b.uid=? and b.status='Completed' and p.paid>0`,
      visitDay,
      visitDay,
      uid,
    )
    if (Number(visits.earlier) > 0 && Number(visits.same) === 0)
      extra = cfg.repeatVisit
  }
  const bonus = uid ? earn(paid) + extra : 0
  must(
    b.paid === paid,
    'The amount collected must be ' +
      money(paid) +
      '. Check credit and payment before confirming.',
  )
  await db.all(
    'insert into payments(receipt,channel,uid,price,credit,paid,bonus,actor,created) values(?,?,?,?,?,?,?,?,?)',
    receipt,
    channel,
    uid || null,
    price,
    credit,
    paid,
    bonus,
    actor,
    now,
  )
  if (passCredit)
    await db.all(
      'insert into pass_redemptions(receipt,booking,amount) values(?,?,?)',
      receipt,
      pass.id,
      passCredit,
    )
  if (bonus)
    await db.all(
      'insert into ledger(id,uid,delta,reason,actor,created) values(?,?,?,?,?,?)',
      'sale:' + receipt,
      uid,
      bonus,
      channel +
        ' · ' +
        money(paid) +
        ' paid · ' +
        receipt +
        (extra ? ' · Includes ' + extra + ' return visit coins' : ''),
      actor,
      now,
    )
  if (!cafe) {
    await db.all(
      "update bookings set status='Completed',uid=?,rev=rev+1,updated=? where id=?",
      uid || '',
      now,
      receipt,
    )
    await db.all(
      "update outbox set state='superseded' where state='queued' and subject like ?",
      '% ' + receipt,
    )
  }
  return { ok: true, receipt, paid, credit, passCredit, bonus, extra }
}
