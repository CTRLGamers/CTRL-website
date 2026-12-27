import { useState } from 'react'
import {
  weekend,
  rupeesPerCoin,
  money,
  earn,
  today,
  fullDay,
} from '../lib/catalog.mjs'
import { Dialog, Notice, api } from './common'
export function Checkout({ booking, data, close, done }) {
  const cafe = !booking.id
  const [amount, setAmount] = useState(''),
    [phone, setPhone] = useState(''),
    [receipt, setReceipt] = useState(''),
    [passId, enterPass] = useState(''),
    [pass, setPass] = useState(null),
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
      cafe &&
      c.category === 'Café',
  )
  const coins = claim ? -claim.value * rupeesPerCoin : 0,
    passCredit = pass ? Math.min(pass.remaining, Math.max(0, price)) : 0,
    credit = coins + passCredit,
    paid = price - credit
  async function checkPass() {
    wait(true)
    err('')
    setPass(null)
    try {
      setPass(await api('pass', { passId: passId.trim() }))
    } catch (e) {
      err(e.message)
    } finally {
      wait(false)
    }
  }
  async function commit(e) {
    e.preventDefault()
    if (busy || (passId.trim() && !pass) || paid < 0 || price <= 0) return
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
        passId: pass?.id,
        paid,
      })
      done(
        sale.receipt +
          ' · Paid ' +
          money(sale.paid) +
          ' · ' +
          sale.bonus +
          ' coins earned' +
          (sale.passCredit
            ? ' · ' + money(sale.passCredit) + ' pass credit used'
            : ''),
      )
    } catch (e) {
      if (pass) setPass(null)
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
            <label>
              Full-day booking ID (optional)
              <input
                autoComplete="off"
                placeholder="CTRL-…"
                maxLength={32}
                value={passId}
                disabled={busy}
                onChange={(e) => {
                  enterPass(e.target.value)
                  setPass(null)
                  err('')
                }}
              />
            </label>
            {passId.trim() && (
              <button
                type="button"
                className="text"
                disabled={busy}
                onClick={checkPass}
              >
                {pass ? 'Refresh pass' : 'Check pass'}
              </button>
            )}
            {pass && (
              <Notice>
                {pass.name} · {money(pass.remaining)} remaining. Verify the pass
                holder before applying credit.
              </Notice>
            )}
            {price >= 799 && weekend(today()) && (
              <Notice>Include a free warm brownie with ice cream.</Notice>
            )}
          </>
        ) : (
          <>
            <p>
              {booking.id} · {booking.name}
            </p>
            {fullDay(booking.items) && (
              <Notice>
                Payment activates ₹200 at Coco Café for today’s visit. Ask the
                guest to show this booking ID.
              </Notice>
            )}
            {booking.items.some((i) => i.bundle) && (
              <Notice>
                Include a Classic Cold Coffee with each gamer bundle.
              </Notice>
            )}
            {booking.items.some(
              (i) => i.key === 'desk' && i.duration === 240,
            ) && <Notice>Offer one hot Masala Chai or Americano.</Notice>}
          </>
        )}
        {member ? (
          <>
            <p>Member · {member.name}</p>
            {cafe && (
              <>
                {' '}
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
            )}
          </>
        ) : (
          <p>Guest payment · No coins earned</p>
        )}
        <div className="row">
          <span>Listed price</span>
          {money(price)}
        </div>
        <div className="row">
          <span>CTRL Coins credit</span>− {money(coins)}
        </div>
        {pass && (
          <div className="row">
            <span>Full-day credit</span>− {money(passCredit)}
          </div>
        )}
        {pass && (
          <small>
            Pass balance after payment · {money(pass.remaining - passCredit)}
          </small>
        )}
        <div className="row total">
          <b>Collect</b>
          <b>{paid < 0 ? 'Check credits' : money(paid)}</b>
        </div>
        {member && (
          <small>{earn(Math.max(0, paid))} base coins on this payment</small>
        )}
        <Notice
          error={
            error ||
            (phone && !member
              ? 'Check the member phone or leave it blank for guest payment.'
              : code && !claim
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
            !!(passId.trim() && !pass) ||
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
          ['Pass credit', money(sum('pass_credit'))],
          ['CTRL Coins credit', money(sum('credit') - sum('pass_credit'))],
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
            {p.pass_id && (
              <small>
                {money(p.pass_credit)} from pass {p.pass_id}
              </small>
            )}
          </p>
        </div>
      ))}
    </>
  )
}
