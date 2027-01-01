import { useEffect, useState, useRef } from 'react'
import {
  Plus,
  Minus,
  Trash2,
  Check,
  CircleCheck,
  Clock,
  CircleX,
  CalendarDays,
  Copy,
  Printer,
  MapPin,
} from 'lucide-react'
import {
  group,
  resource,
  recovery,
  OPEN,
  fullDay,
  today,
  groups,
  rate,
  passName,
  money,
  first,
  minutes,
  clock,
  dateLabel,
  maps,
  itemText,
  address,
} from '../lib/catalog.mjs'
import {
  api,
  track,
  Title,
  ContactFields,
  Consent,
  Chat,
  Directions,
  Notice,
  dataOf,
} from './common'
const mk = (key, d) => ({
  key,
  duration: group(key)[3].includes(d) ? d : group(key)[3][0],
  qty: 1,
})
export function Book({
  cfg: initialConfig,
  bookingContact,
  signed,
  mailReady,
  email,
  fullName,
  staffMode = false,
  existing,
  onSave,
}) {
  const [lines, change] = useState(existing?.items || [mk('pro', 60)]),
    [day, setDay] = useState(existing?.day || ''),
    [period, setPeriod] = useState(null),
    [quote, setQuote] = useState({}),
    [times, setTimes] = useState(null),
    [start, select] = useState(null),
    [busy, button] = useState(false),
    [error, err] = useState(''),
    [refresh, rerun] = useState(0),
    [initial, started] = useState(false),
    [lookup, failed] = useState('')
  const cfg = quote.rates
    ? { ...initialConfig, rates: quote.rates }
    : initialConfig
  const edit = existing?.id,
    rev = existing?.rev
  const attempt = useRef(null)
  useEffect(() => {
    if (!staffMode) {
      const q = new URLSearchParams(location.search)
      if (group(q.get('plan')))
        change([
          {
            ...mk(q.get('plan'), Number(q.get('duration'))),
            bundle:
              q.get('plan') === 'pro' &&
              q.get('duration') === '180' &&
              q.has('bundle'),
          },
        ])
    }
    setDay(existing?.day || first())
    started(true)
  }, [])
  useEffect(() => {
    let stale = false
    if (!day || !initial) return
    setTimes(null)
    setPeriod(null)
    select(null)
    failed('')
    const read = async (init) => {
      try {
        const result = await api('slots', { items: lines, day, edit, rev })
        const { slots } = result
        if (stale) return
        setQuote(result)
        if (init && existing && slots.includes(existing.start))
          setPeriod(periodOf(existing.start))
        setTimes(slots)
        failed('')
        select((t) =>
          slots.includes(t)
            ? t
            : init && existing && slots.includes(existing.start)
              ? existing.start
              : null,
        )
      } catch (e) {
        if (!stale) {
          failed(e.message)
          setTimes([])
        }
      }
    }
    read(true)
    const timer = setInterval(() => {
      if (!document.hidden) read(false)
    }, 20000)
    return () => {
      stale = true
      clearInterval(timer)
    }
  }, [lines, day, refresh, initial])
  const update = (j, props) =>
    change(lines.map((l, i) => (i === j ? { ...l, ...props } : l)))
  const allowed = (key, index = -1) => {
    const others = lines.filter((_, j) => j !== index)
    return !others.some(
      (l) =>
        resource(l.key) === resource(key) ||
        (fullDay(others) && recovery(key) && recovery(l.key)),
    )
  }
  const remaining = groups.filter((g) => allowed(g[0]))
  const periods = ['Morning', 'Afternoon', 'Evening']
  const periodOf = (t) => (t < 720 ? 0 : t < 1020 ? 1 : 2)
  const available = periods.map(
    (_, i) => times?.filter((t) => periodOf(t) === i) || [],
  )
  const visible = available[period]?.length
    ? period
    : available.findIndex((v) => v.length)
  const total =
    quote.prices?.[start] ??
    lines.reduce(
      (s, l) => s + rate(cfg, l.key, l.duration, day, start, lines) * l.qty,
      0,
    )
  async function submit(e) {
    const details = dataOf(e)
    err('')
    if (start === null || !times?.includes(start)) {
      err('Pick a free time for all your stations.')
      return
    }
    button(true)
    try {
      const payload = {
        ...details,
        day,
        items: lines,
        start,
        price: total,
        requireAccount: !!signed || staffMode,
        edit,
        rev,
      }
      const selection = JSON.stringify(payload)
      if (attempt.current?.selection !== selection)
        attempt.current = { selection, id: crypto.randomUUID() }
      const result = await api('book', {
        ...payload,
        attempt: attempt.current.id,
      })
      if (staffMode) {
        onSave(result)
        return
      }
      track(
        result.status === 'Pending' ? 'booking_requested' : 'booking_complete',
        { value: result.price, currency: 'INR' },
      )
      try {
        sessionStorage.setItem(
          'mail:' + result.id,
          result.emailed ? result.status : 'no',
        )
      } catch {}
      window.location.assign('/confirmation#' + result.id)
    } catch (e) {
      button(false)
      err(e.message)
      if (/slot|time|rates changed/i.test(e.message)) rerun((n) => n + 1)
    }
  }
  return (
    <div className={staffMode ? '' : 'wrap inside'}>
      <Title label={staffMode ? 'Front desk' : 'Sarjapura · Bengaluru'}>
        {edit ? 'Change a ' : staffMode ? 'Add a ' : 'Book a '}
        <em>session.</em>
      </Title>
      <p>
        {staffMode
          ? 'Choose your setup and a shared start time. Pay at the counter.'
          : 'Choose your setup and start time. Staff will review your request before confirming. Pay at the counter.'}
        {!staffMode && (
          <>
            {' '}
            Already have an ID?{' '}
            <a href="/confirmation" className="inline">
              Find your booking
            </a>
            .
          </>
        )}
      </p>
      <form
        className={'booking ' + (staffMode ? 'compact' : '')}
        onSubmit={submit}
      >
        <div className="stack">
          <div className="panel">
            <h3>Stations</h3>
            {lines.map((l, i) => {
              const g = group(l.key)
              return (
                <div className="selection" key={i}>
                  <div className="stationline">
                    <label>
                      Station
                      <select
                        aria-label={'Station ' + (i + 1)}
                        value={l.key}
                        onChange={(e) =>
                          update(i, { ...mk(e.target.value), bundle: false })
                        }
                      >
                        {groups
                          .filter((g) => g[0] === l.key || allowed(g[0], i))
                          .map(([k, n]) => (
                            <option key={k} value={k}>
                              {n}
                            </option>
                          ))}
                      </select>
                    </label>
                    <label>
                      Duration
                      <select
                        aria-label={'Duration ' + (i + 1)}
                        value={l.bundle ? 'bundle' : l.duration}
                        onChange={(e) =>
                          update(i, {
                            duration: +e.target.value || 180,
                            bundle: e.target.value === 'bundle',
                          })
                        }
                      >
                        {g[3].map((v) => (
                          <option
                            key={v}
                            value={v}
                            disabled={
                              l.key === 'desk' &&
                              v === 600 &&
                              lines.filter((x) => recovery(x.key)).length > 1
                            }
                          >
                            {l.key === 'desk' && v === 600
                              ? 'Full day'
                              : l.key === 'desk' && v === 240
                                ? 'Sprint'
                                : minutes(v)}
                          </option>
                        ))}
                        {l.key === 'pro' && (
                          <option value="bundle">Bundle · 3 hr</option>
                        )}
                      </select>
                    </label>
                    <div>
                      <span className="label">Quantity</span>
                      <div className="stepper">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          disabled={l.qty === 1}
                          onClick={() => update(i, { qty: l.qty - 1 })}
                        >
                          <Minus />
                        </button>
                        <b>{l.qty}</b>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          disabled={l.qty >= g[2]}
                          onClick={() => update(i, { qty: l.qty + 1 })}
                        >
                          <Plus />
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="row">
                    <small>
                      {g[2]} {g[2] === 1 ? 'unit' : 'units'} ·{' '}
                      {money(rate(cfg, l.key, l.duration, day, start, lines))}{' '}
                      each
                      {(l.bundle || (l.key === 'desk' && l.duration > 60)) && (
                        <small className="benefit">
                          {passName(l.key, l.duration, l.bundle)}
                        </small>
                      )}
                    </small>
                    {lines.length > 1 && (
                      <button
                        type="button"
                        className="text"
                        aria-label="Remove station"
                        onClick={() => change(lines.filter((_, j) => j !== i))}
                      >
                        <Trash2 />
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
            {fullDay(lines) && !lines.some((l) => recovery(l.key)) && (
              <>
                <button
                  type="button"
                  className="text addfoot"
                  onClick={() => change([...lines, mk('foot', 15)])}
                >
                  <Plus />
                  Add 15 min foot massage · {money(cfg.rates.unwind)}
                </button>
                <span> or </span>
                <button
                  type="button"
                  className="text addfoot"
                  onClick={() => change([...lines, mk('chair', 20)])}
                >
                  <Plus />
                  Add 20 min full-body zero-gravity chair massage ·{' '}
                  {money(cfg.rates.unwindChair)}
                </button>
              </>
            )}
            {lines.some((l) => l.key === 'desk') && (
              <small>
                Maximum 10 hours per day. Full-day café credit is valid on your
                visit date after payment.
              </small>
            )}
            {remaining.length > 0 && (
              <button
                type="button"
                className="text"
                onClick={() => change([...lines, mk(remaining[0][0])])}
              >
                <Plus />
                Add another station type
              </button>
            )}
          </div>
          <section className="panel">
            <h3>Choose your time</h3>
            <label>
              Visit date
              <input
                aria-label="Visit date"
                type="date"
                min={first()}
                value={day}
                required
                onChange={(e) => setDay(e.target.value)}
              />
            </label>
            <div className="row">
              <b>Available times · IST</b>
              <button
                type="button"
                onClick={() => rerun((n) => n + 1)}
                className="text"
              >
                Refresh
              </button>
            </div>
            <p className="hint">
              Happy hours apply to sessions entirely within Mon–Fri, 10 am–5 pm
              IST. The gamer bundle and Sprint are available only then. Select a
              time for your exact total.{' '}
              {day === OPEN ? 'Opening day starts at noon. ' : ''}All sessions
              end by midnight.
            </p>
            {lookup ? (
              <Notice error={lookup} />
            ) : !day ? (
              <p>Choose a date.</p>
            ) : times === null ? (
              <p>Checking availability…</p>
            ) : times.length ? (
              <>
                <div className="periods" role="group" aria-label="Time of day">
                  {periods.map((name, i) => (
                    <button
                      key={name}
                      type="button"
                      disabled={!available[i].length}
                      aria-pressed={visible === i}
                      onClick={() => {
                        setPeriod(i)
                        if (i !== visible) select(null)
                      }}
                    >
                      {name}
                      <small>
                        {available[i].length || 'No'}{' '}
                        {available[i].length === 1 ? 'slot' : 'slots'}
                      </small>
                    </button>
                  ))}
                </div>
                <div className="timegrid">
                  {available[visible].map((t) => (
                    <button
                      type="button"
                      aria-pressed={start === t}
                      key={t}
                      onClick={() => {
                        select(t)
                        err('')
                      }}
                    >
                      {clock(t)}
                      <small>
                        {money(
                          quote.prices?.[t] ??
                            lines.reduce(
                              (sum, l) =>
                                sum +
                                l.qty *
                                  rate(cfg, l.key, l.duration, day, t, lines),
                              0,
                            ),
                        )}
                      </small>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p>
                No slots available for this combination. Try another date or
                duration.
              </p>
            )}
          </section>
        </div>
        <div className="panel summary">
          <h3>{staffMode ? 'Customer details' : 'Your session'}</h3>
          <p>
            {day && dateLabel(day)}
            {start !== null ? ' · ' + clock(start) + ' IST' : ''}
          </p>
          {lines.map((l) => (
            <div className="row" key={l.key}>
              <span>
                {l.qty} × {group(l.key)[1]} ·{' '}
                {passName(l.key, l.duration, l.bundle)}
              </span>
              <b>
                {money(l.qty * rate(cfg, l.key, l.duration, day, start, lines))}
              </b>
            </div>
          ))}
          <div className="row total">
            <strong>At the counter</strong>
            <strong>{start === null ? 'Select a time' : money(total)}</strong>
          </div>
          <small>
            {start === null
              ? 'Standard prices shown until you pick a time.'
              : 'Members earn ' +
                Math.floor(total / 100) * 10 +
                ' coins on full payment.'}{' '}
            Credit reduces the eligible spend.
          </small>
          {staffMode && !edit && (
            <label>
              Booking source
              <select name="source">
                <option>Walk-in</option>
                <option>Phone</option>
              </select>
            </label>
          )}
          <ContactFields
            person={
              existing ||
              (staffMode ? {} : bookingContact || { email, fullName })
            }
            profile={!staffMode && !!bookingContact}
          />
          <Consent />
          {!staffMode && !mailReady && (
            <small>
              Save your booking ID on the next screen. Email receipts are
              currently unavailable.
            </small>
          )}
          <p>{cfg.age}</p>
          {!staffMode && (
            <Notice>
              We’ll hold your slot during review. Please wait for CTRL to
              confirm before travelling.
            </Notice>
          )}
          <Notice error={error} />
          <button
            className="btn primary"
            disabled={busy || !day || !times?.length}
          >
            <CalendarDays />
            {busy
              ? 'Saving…'
              : edit
                ? 'Save changes'
                : staffMode
                  ? 'Confirm booking'
                  : 'Request booking'}
          </button>
          <small>
            By booking, you accept the{' '}
            <a className="inline" href="/policies" target="_blank">
              terms, age and cancellation rules
            </a>
            .
          </small>
          {!staffMode && <Chat />}
        </div>
      </form>
    </div>
  )
}
function wasEmailed(id, status) {
  try {
    return sessionStorage.getItem('mail:' + id) === status
  } catch {
    return false
  }
}
const bookingId = /^CTRL-[A-F0-9]{20}$/
export function Receipt() {
  const [r, set] = useState(null),
    [error, err] = useState(''),
    [loading, wait] = useState(true),
    [reference, remember] = useState(''),
    [retry, refresh] = useState(0),
    [msg, copy] = useState('Copy ID')
  useEffect(() => {
    let sequence = 0
    const load = async () => {
      const current = ++sequence
      const id = location.hash.slice(1).toUpperCase()
      remember(bookingId.test(id) ? id : '')
      set(null)
      copy('Copy ID')
      err('')
      if (!bookingId.test(id)) {
        if (id) err('Enter the full booking ID, starting with CTRL-.')
        wait(false)
        return
      }
      wait(true)
      try {
        const result = await api('receipt', { id })
        if (sequence === current) set(result)
      } catch (e) {
        if (sequence === current) err(e.message)
      } finally {
        if (sequence === current) wait(false)
      }
    }
    const revisit = () => {
      if (location.hash) load()
    }
    load()
    window.addEventListener('hashchange', load)
    window.addEventListener('focus', revisit)
    return () => {
      sequence++
      window.removeEventListener('hashchange', load)
      window.removeEventListener('focus', revisit)
    }
  }, [retry])
  return (
    <div className="wrap inside narrow">
      {loading ? (
        <p role="status">Looking up your session…</p>
      ) : !r ? (
        <>
          <Title label="Your visit">
            Find your <em>booking.</em>
          </Title>
          <form
            className="panel"
            onSubmit={(e) => {
              e.preventDefault()
              const id = e.currentTarget.elements.reference.value
                .trim()
                .toUpperCase()
              if (!bookingId.test(id))
                return err('Enter the full booking ID, starting with CTRL-.')
              if (location.hash === '#' + id) refresh((n) => n + 1)
              else location.hash = id
            }}
          >
            <label>
              Booking ID
              <input
                id="reference"
                required
                autoComplete="off"
                spellCheck={false}
                placeholder="CTRL-…"
                maxLength={40}
                defaultValue={reference}
              />
            </label>
            <p>
              Use the ID from your booking request. Keep it private, as anyone
              with the ID can view this receipt.
            </p>
            <Notice error={error} />
            <button className="btn primary">View booking</button>
          </form>
          <p>
            Lost your ID?{' '}
            <a className="inline" href="tel:+919999912509">
              Call the lounge
            </a>{' '}
            for help.
          </p>
        </>
      ) : (
        <div className="panel receipt">
          {r.status === 'Pending' ? (
            <Clock />
          ) : ['Declined', 'Cancelled'].includes(r.status) ? (
            <CircleX />
          ) : (
            <CircleCheck />
          )}
          <h2>
            {r.status === 'Pending' ? (
              <>
                Awaiting <em>approval.</em>
              </>
            ) : (
              <>
                Booking <em>{r.status.toLowerCase()}.</em>
              </>
            )}
          </h2>
          {r.status === 'Pending' && (
            <>
              <Notice>
                Your request is pending. We’re holding the slot while staff
                review it. Wait for confirmation before visiting.
              </Notice>
              <button className="text" onClick={() => refresh((n) => n + 1)}>
                Refresh status
              </button>
            </>
          )}
          {r.status === 'Declined' && (
            <p>
              CTRL couldn’t accommodate this request. No payment is due.{' '}
              <a className="inline" href="/book">
                Request another time
              </a>
            </p>
          )}
          <div className="row">
            <strong>{r.id}</strong>
            <button
              className="text"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(r.id)
                  copy('Copied')
                } catch {
                  copy('Select the ID to copy it')
                }
              }}
            >
              <Copy />
              {msg}
            </button>
          </div>
          <h3>
            {dateLabel(r.day)} · {clock(r.start)} IST
          </h3>
          {r.items.map((i) => (
            <div key={i.key} className="row">
              {itemText([i])}
              <b>{money(i.price)}</b>
            </div>
          ))}
          <div className="total row">
            <b>
              {r.status === 'Pending'
                ? 'Estimated total'
                : r.status === 'Declined'
                  ? 'Amount due'
                  : r.status === 'Cancelled'
                    ? 'Cancelled total'
                    : r.status === 'Completed'
                      ? 'Paid at the counter'
                      : 'Pay at the counter'}
            </b>
            <b>{money(r.status === 'Declined' ? 0 : (r.paid ?? r.price))}</b>
          </div>{' '}
          {!!r.credit && <p>{money(r.credit)} paid with CTRL Coins</p>}
          {fullDay(r.items) &&
            ['Confirmed', 'Completed'].includes(r.status) && (
              <Notice>
                {r.day < today()
                  ? 'Café credit expired at midnight on the visit date.'
                  : r.status === 'Confirmed'
                    ? 'Show this booking ID at Coco Café after paying for your pass. ₹200 credit is valid on your visit date.'
                    : 'Coco Café credit remaining · ' +
                      money(r.passRemaining) +
                      ' · Valid until midnight IST.'}
              </Notice>
            )}
          <p>{address}</p>
          <p>
            {r.status === 'Pending' &&
              wasEmailed(r.id, r.status) &&
              'Request acknowledgement sent. '}
            {r.status === 'Confirmed' &&
              wasEmailed(r.id, r.status) &&
              'Confirmation email sent. '}
            Save your booking ID to check the status in Find booking.
          </p>
          <div className="actions">
            <Directions />
            <button className="text" onClick={() => window.print()}>
              <Printer />
              Print / save PDF
            </button>
          </div>
          <Chat id={r.id} />
          <a className="text" href="/confirmation">
            Find another booking
          </a>
        </div>
      )}
    </div>
  )
}
