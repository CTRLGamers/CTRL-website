import { today, ist, money, earn } from './catalog.mjs'
import { Issue, must, numPhone } from './core.mjs'

export async function wallet(db, uid, lock = false) {
  if (lock)
    must(
      await db.one('select uid from members where uid=? for update', uid),
      'Complete your profile first.',
    )
  const { balance, held } = await db.one(
    `select
  coalesce((select sum(delta) from ledger where uid=?),0)::int as balance,
  coalesce((select sum(-value) from claims where uid=? and status='Pending' and value<0),0)::int as held`,
    uid,
    uid,
  )
  return { balance, held, available: balance - held }
}

// This function runs entirely within one database transaction. The receipt, hold,
// coin debit, earnings and booking status either all commit or all roll back.
export async function settle(db, b, actor, now) {
  const cafe = b.action === 'cafe'
  let price, receipt, member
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
  let credit = 0
  if (uid) await wallet(db, uid, true)
  if (b.claim) {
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
    credit = -claim.value / 10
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
  const paid = price - credit,
    bonus = uid ? earn(paid) : 0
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
  if (bonus)
    await db.all(
      'insert into ledger(id,uid,delta,reason,actor,created) values(?,?,?,?,?,?)',
      'sale:' + receipt,
      uid,
      bonus,
      channel + ' · ' + money(paid) + ' paid · ' + receipt,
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
  return { ok: true, receipt, paid, credit, bonus }
}
