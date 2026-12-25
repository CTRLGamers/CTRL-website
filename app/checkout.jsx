import { useState } from 'react'
import { money, earn, today } from '../lib/catalog.mjs'
import { Dialog, Notice, api } from './common'
export function Checkout({ booking, data, close, done }) {
  const cafe = !booking.id
  const [amount, setAmount] = useState(''),
    [phone, setPhone] = useState(''),
    [receipt, setReceipt] = useState(''),
    [code, setCode] = useState(''),
    [error, err] = useState(''),
    [busy, wait] = useState(false)
  const price = cafe ? Number(amount) : booking.price
  const member = data.members.find((m) =>
    cafe
      ? m.phone === '+91' + phone.replace(/\D/g, '').slice(-10)
      : booking.uid
        ? m.uid === booking.uid
        : m.phone === booking.phone && m.email === booking.email,
  )
  const claim = data.claims.find(
    (c) =>
      c.uid === member?.uid &&
      c.value < 0 &&
      c.status === 'Pending' &&
      c.id === code.trim().toUpperCase() &&
      c.category === (cafe ? 'Café' : 'Gaming'),
  )
  const credit = claim ? -claim.value / 10 : 0,
    paid = price - credit
  async function commit(e) {
    e.preventDefault()
    wait(true)
    err('')
    try {
      const sale = await api(cafe ? 'cafe' : 'status', {
        id: booking.id,
        rev: booking.rev,
        status: 'Completed',
        price,
        phone,
        receipt,
        claim: code.trim(),
        paid,
      })
      done(
        sale.receipt +
          ' · Paid ' +
          money(sale.paid) +
          ' · ' +
          sale.bonus +
          ' coins earned',
      )
    } catch (e) {
      err(e.message)
    } finally {
      wait(false)
    }
  }
  return (
    <Dialog label="Counter payment" close={close}>
      <form className="sectionPad checkout" onSubmit={commit}>
        <h3>{cafe ? 'Coco Café' : 'Counter payment'}</h3>
        {cafe ? (
          <>
            <label>
              Receipt number
              <input
                value={receipt}
                required
                maxLength={48}
                onChange={(e) => setReceipt(e.target.value)}
                placeholder="Unique bill number"
              />
            </label>
            <label>
              Total before credit (₹)
              <input
                type="number"
                required
                min="1"
                max="100000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
            <label>
              Member phone (optional)
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </label>
          </>
        ) : (
          <p>
            {booking.id} · {booking.name}
          </p>
        )}
        {member ? (
          <>
            <p>Member · {member.name}</p>
            <label>
              Credit request ID (optional)
              <input
                autoComplete="off"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Shown in member wallet"
              />
            </label>
            <small>Verify the request on the member’s device.</small>
          </>
        ) : (
          <p>Guest payment · No coins earned</p>
        )}
        <div className="row">
          <span>Listed price</span>
          {money(price)}
        </div>
        <div className="row">
          <span>CTRL credit</span>− {money(credit)}
        </div>
        <div className="row total">
          <b>Collect</b>
          <b>{money(paid)}</b>
        </div>
        {member && (
          <small>{earn(Math.max(0, paid))} coins on this payment</small>
        )}
        <Notice
          error={
            error ||
            (code && !claim
              ? 'No matching request for this member and purchase.'
              : credit > price
                ? 'Credit exceeds this bill.'
                : '')
          }
        />
        <button
          className="btn primary"
          disabled={
            busy ||
            price <= 0 ||
            credit > price ||
            !!(code && !claim) ||
            !!(cafe && phone && !member)
          }
        >
          Confirm payment received
        </button>
      </form>
    </Dialog>
  )
}
export function Reports({ data, date, filter }) {
  const sum = (k) => data.payments.reduce((v, p) => v + p[k], 0)
  return (
    <>
      <h3>Daily settlement</h3>
      <label>
        Payment date · IST
        <input
          type="date"
          value={date || today()}
          onChange={(e) => filter(e.target.value)}
        />
      </label>
      <div className="totals">
        {[
          ['Collected', money(sum('paid'))],
          ['Credits used', money(sum('credit'))],
          ['Coins awarded', sum('bonus')],
          ['Bills', data.payments.length],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <b>{v}</b>
          </div>
        ))}
      </div>
      {data.payments.map((p) => (
        <div className="record" key={p.receipt}>
          <b>
            {p.receipt} · {p.channel}
          </b>
          <p>
            {money(p.paid)} paid · {money(p.credit)} credit · {p.bonus} coins
            earned
          </p>
        </div>
      ))}
    </>
  )
}
