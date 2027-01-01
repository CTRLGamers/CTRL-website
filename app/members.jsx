import { Login, Logout } from './login'
import { Checkout, Reports } from './checkout'
import { useState, useEffect, useRef } from 'react'
import {
  CalendarDays,
  Coins,
  UserRound,
  Check,
  Gift,
  Users,
  Plus,
  Settings,
  Trophy,
  Search,
  Mail,
  Monitor,
  Clock,
  Gamepad2,
  Coffee,
} from 'lucide-react'
import {
  api,
  track,
  Title,
  Notice,
  Dialog,
  Consent,
  ContactFields,
  dataOf,
  stamp,
  Chat,
} from './common'
import { Book } from './booking'
import {
  money,
  rupeesPerCoin,
  coinPolicy,
  minutes,
  itemText,
  groups,
  group,
  clock,
  dateLabel,
  tasks,
  configKeys,
  prices,
  photo,
  photos,
  insta,
  today,
} from '../lib/catalog.mjs'
function Register({ person, onSave }) {
  const [creator, toggle] = useState(person.influencer || false),
    [category, set] = useState(person.category || 'Student'),
    [error, err] = useState(''),
    [saving, wait] = useState(false)
  async function save(e) {
    const data = dataOf(e)
    wait(true)
    err('')
    try {
      await api('profile', { ...data, influencer: creator })
      if (!person.uid) track('sign_up', { method: 'member' })
      onSave()
    } catch (e) {
      err(e.message)
    } finally {
      wait(false)
    }
  }
  return (
    <form className="panel" onSubmit={save}>
      <h3>
        <UserRound />
        {person.uid ? 'Edit your profile' : 'Join CTRL Coins'}
      </h3>
      <ContactFields person={person} profile />
      <div className="fields">
        <label>
          Age
          <input
            type="number"
            name="age"
            required
            min="1"
            max="110"
            defaultValue={person.age}
          />
        </label>
        <label>
          Category
          <select
            name="category"
            value={category}
            onChange={(e) => set(e.target.value)}
          >
            <option>Student</option>
            <option>Working professional</option>
          </select>
        </label>
        <label>
          Booking location (optional)
          <input
            name="location"
            defaultValue={person.location}
            placeholder="Area or neighbourhood"
          />
        </label>
        <label>
          PG or apartment (optional)
          <input name="stay" defaultValue={person.stay} />
        </label>
      </div>
      <label>
        What games do you play?
        <textarea
          name="games"
          defaultValue={person.games}
          required
          maxLength="350"
          placeholder="VALORANT, Tekken 8…"
        />
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={creator}
          onChange={(e) => toggle(e.target.checked)}
        />
        I’m an influencer or content creator
      </label>
      {creator && (
        <div className="fields">
          {['Instagram', 'YouTube'].map((k) => (
            <label key={k}>
              {k} profile
              <input
                type="url"
                name={k.toLowerCase()}
                defaultValue={person[k.toLowerCase()]}
                required
                placeholder="https://"
              />
            </label>
          ))}
        </div>
      )}
      {category !== 'Student' && (
        <label>
          LinkedIn or social profile (optional)
          <input
            type="url"
            name="linkedin"
            defaultValue={person.linkedin}
            placeholder="https://"
          />
        </label>
      )}
      <Consent />
      <Notice error={error} />
      <button disabled={saving} className="btn primary">
        {person.uid ? 'Save profile' : 'Create profile'}
      </button>
    </form>
  )
}
function Rewards({ cfg, data, update }) {
  const [category, select] = useState(tasks[0]),
    [error, err] = useState(''),
    [message, set] = useState(''),
    [busy, wait] = useState(false)
  const [amount, amountSet] = useState(String(rupeesPerCoin))
  const available = data.available,
    limit = available * rupeesPerCoin
  const pending = data.claims.find((c) => c.status === 'Pending' && c.value < 0)
  async function request(type, detail) {
    err('')
    set('')
    wait(true)
    try {
      const { id } = await api('claim', {
        category: type,
        detail,
        credit: Number(amount),
      })
      set(
        'Request ' +
          id +
          ' is ready for staff review. Show the ID at the counter.',
      )
      update()
    } catch (e) {
      err(e.message)
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <div className="panel">
        <h3>
          <Gift />
          Use your credit
        </h3>
        {pending ? (
          <>
            <p>
              {pending.category} · {pending.detail}
            </p>
            <p>Show this request at the counter when paying.</p>
            <strong className="requestid">{pending.id}</strong>
            <button
              className="text"
              disabled={busy}
              onClick={async () => {
                wait(true)
                try {
                  await api('release', { id: pending.id })
                  set('Credit released.')
                  update()
                } catch (e) {
                  err(e.message)
                } finally {
                  wait(false)
                }
              }}
            >
              Release reserved coins
            </button>
          </>
        ) : limit > 0 ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              request('Café')
            }}
          >
            <div className="fields">
              <p>Coco Café only</p>
              <label>
                Credit in ₹ (up to {limit})
                <input
                  required
                  type="number"
                  min={rupeesPerCoin}
                  step={rupeesPerCoin}
                  max={limit}
                  value={amount}
                  onChange={(e) => amountSet(e.target.value)}
                />
              </label>
            </div>
            <button className="btn primary" disabled={busy}>
              {Number(amount) > 0 && Number(amount) % rupeesPerCoin === 0
                ? 'Reserve ' +
                  Number(amount) / rupeesPerCoin +
                  (Number(amount) === rupeesPerCoin ? ' coin' : ' coins')
                : 'Enter a multiple of ₹' + rupeesPerCoin}
            </button>
          </form>
        ) : (
          <p>Each eligible coin gives you ₹{rupeesPerCoin} off at Coco Café.</p>
        )}
        <Notice error={error}>{message}</Notice>
        <h3>Feedback & social activity</h3>
        <p>
          Share one submission per activity each day. Staff review requests at
          the lounge.
          {!(tasks.indexOf(category) < 3 ? cfg.feedback : cfg.social) &&
            ' This activity earns no extra coins.'}
        </p>
        <form
          onSubmit={(e) => {
            const d = dataOf(e)
            request(category, d.detail)
          }}
        >
          <label>
            Activity
            <select value={category} onChange={(e) => select(e.target.value)}>
              {tasks.map((k, i) => (
                <option key={k} value={k}>
                  {k}
                  {(i < 3 ? cfg.feedback : cfg.social) > 0
                    ? ' · ' + (i < 3 ? cfg.feedback : cfg.social) + ' coins'
                    : ''}
                </option>
              ))}
            </select>
          </label>
          {tasks.indexOf(category) > 2 && (
            <p>
              For activity on{' '}
              <a
                className="inline"
                href={insta}
                rel="noreferrer"
                target="_blank"
              >
                @ctrl_sarjapura
              </a>
              , include your handle and a link. Staff check submissions
              manually.
            </p>
          )}
          <label>
            {tasks.indexOf(category) < 3
              ? 'Your feedback'
              : 'Profile and post details'}
            <textarea
              required
              minLength="5"
              maxLength="700"
              name="detail"
              key={category}
            />
          </label>
          <button disabled={busy} className="btn rim">
            Submit for review
          </button>
        </form>
      </div>
      <div className="panel">
        <h3>Reward requests</h3>
        {!data.claims.length && <p>Your requests will appear here.</p>}
        {data.claims.map((c) => (
          <div key={c.id} className="reward row">
            <span>
              {c.category}
              <small>{c.id}</small>
            </span>
            <b>{c.status}</b>
          </div>
        ))}
        <h3>Coin history</h3>
        {data.ledger.length === 0 ? (
          <p>No transactions yet.</p>
        ) : (
          data.ledger.map((l, i) => (
            <div className="reward row" key={i}>
              <span>
                {l.reason}
                <small>{stamp(l.created)}</small>
              </span>
              <b>
                {l.delta > 0 ? '+' : ''}
                {l.delta}
              </b>
            </div>
          ))
        )}
      </div>
    </>
  )
}
export function Account(props) {
  const { cfg } = props
  const [data, set] = useState(null),
    [editing, edit] = useState(false),
    [error, err] = useState('')
  function load() {
    api('account')
      .then((d) => {
        set(d)
        edit(false)
      })
      .catch((e) => err(e.message))
  }
  useEffect(() => {
    if (props.signed) {
      load()
      const refresh = () => {
        if (!document.hidden)
          api('account')
            .then(set)
            .catch((e) => err(e.message))
      }
      window.addEventListener('focus', refresh)
      return () => window.removeEventListener('focus', refresh)
    }
  }, [])
  return (
    <div className="wrap inside">
      <Title label="Membership">
        CTRL <em>Coins.</em>
      </Title>
      <p>Earn 10 coins per ₹100 paid. {coinPolicy}</p>
      {cfg.repeatVisit > 0 && (
        <p>
          Earn {cfg.repeatVisit} extra coins on your first paid session of each
          return day.
        </p>
      )}
      {!props.signed ? (
        <div className="two">
          <Login {...props} />
          <div className="how">
            <h3>Your visits, in one place</h3>
            <p>
              Check bookings, see your balance and reserve credit for your next
              bill.
            </p>
            <p>Already a member? Use the email address you registered with.</p>
            <a className="text" href="/book">
              Book as a guest →
            </a>
          </div>
        </div>
      ) : !data ? (
        error ? (
          <Notice error={error} />
        ) : (
          <p>Opening your wallet…</p>
        )
      ) : (
        <div className="two account">
          <div className="stack">
            <div className="panel balance">
              <h3>
                <Coins />
                {data.member?.name || 'Your wallet'}
              </h3>
              <strong>{data.balance}</strong> CTRL Coins
              {data.held > 0 && <p>{data.held} reserved for pending rewards</p>}
              <p>
                {money(data.available * rupeesPerCoin)} available at Coco Café
              </p>
              {data.locked > 0 && (
                <p>{data.locked} coins unlock tomorrow at midnight IST.</p>
              )}
              <button className="text" onClick={load}>
                Refresh wallet
              </button>{' '}
              {data.member && (
                <button className="text" onClick={() => edit(!editing)}>
                  {editing ? 'Close editor' : 'Edit profile'}
                </button>
              )}
            </div>
            <div className="panel">
              <h3>My bookings</h3>
              {!data.bookings.length && <p>No sessions yet.</p>}
              {data.bookings.map((r) => (
                <a className="record" key={r.id} href={'/confirmation#' + r.id}>
                  <b>
                    {dateLabel(r.day)} · {clock(r.start)}
                  </b>
                  <p>{itemText(r.items)}</p>
                  <small>
                    {r.id} · {r.status}
                  </small>
                </a>
              ))}
              <a className="text" href="/book">
                Book a session
              </a>
            </div>
            <Logout />
          </div>
          <div className="stack">
            {!data.member || editing ? (
              <Register person={data.member || props} onSave={load} />
            ) : (
              <Rewards cfg={cfg} data={data} update={load} />
            )}
          </div>
        </div>
      )}
    </div>
  )
}
function exportContacts(list) {
  const cell = (v) => {
    let s = String(v ?? '')
    if (/^[\s]*[=+@-]/.test(s) && !/^\+91\d{10}$/.test(s)) s = "'" + s
    return '"' + s.replaceAll('"', '""') + '"'
  }
  const rows = [
    [
      'Name',
      'Phone',
      'Email',
      'Sources',
      'Stations',
      'Visit',
      'Opt-in timestamp',
      'WhatsApp',
    ],
    ...list.map((c) => [
      c.name,
      c.phone,
      c.email,
      c.sources,
      c.stations,
      c.visit,
      c.opted,
      c.consent === 1 ? 'Opted in' : c.consent < 0 ? 'Opted out' : 'No consent',
    ]),
  ]
  const url = URL.createObjectURL(
    new Blob(['\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = 'CTRL-customers-' + today() + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function Customers({ data, run }) {
  const [q, set] = useState(''),
    [scope, filter] = useState('all'),
    [src, source] = useState('')
  const list = data.contacts.filter(
    (c) =>
      (!src || c.sources.split(',').includes(src)) &&
      (scope === 'all' || Number(scope) === c.consent) &&
      [c.name, c.phone, c.email, c.stations, c.visit]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  )
  return (
    <>
      <div className="tools filters">
        <input
          type="search"
          aria-label="Find customer"
          placeholder="Name, phone, station or date"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
        <select aria-label="Channel" onChange={(e) => source(e.target.value)}>
          <option value="">All sources</option>
          {[
            'Website',
            'Walk-in',
            'Phone',
            'Tournament',
            'Offer',
            'Registration',
          ].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select aria-label="Consent" onChange={(e) => filter(e.target.value)}>
          <option value="all">All customers</option>
          <option value="1">WhatsApp opt-ins</option>
          <option value="-1">Opted out</option>
          <option value="0">No opt-in</option>
        </select>
        <button className="btn rim" onClick={() => exportContacts(list)}>
          Export CSV ({list.length})
        </button>
      </div>
      <p>
        Use the opt-in list for offers. Export a fresh copy before every
        campaign.
      </p>
      <button
        className="text"
        type="button"
        onClick={async () => {
          try {
            const latest = await api('board')
            const opted = new Set(
              latest.contacts
                .filter((c) => c.consent === 1)
                .map((c) => c.phone),
            )
            exportContacts(
              list.filter((c) => c.consent === 1 && opted.has(c.phone)),
            )
          } catch {
            alert('Refresh contacts before exporting.')
          }
        }}
      >
        Download WhatsApp opt-ins only
      </button>
      {list.map((c) => {
        const member = data.members.find((m) => m.phone === c.phone)
        return (
          <div className="record" key={c.phone}>
            <div className="row">
              <strong>
                {c.name} · {c.phone}
              </strong>
              <span>
                {c.consent === 1
                  ? 'Opted in ' + stamp(c.opted)
                  : c.consent < 0
                    ? 'Opted out'
                    : 'No opt-in'}
              </span>
            </div>
            <p>
              {c.email} · {c.sources}
            </p>
            <small>
              {c.stations} {c.visit}
            </small>
            {member && (
              <details>
                <summary>Member · {member.balance} coins</summary>
                {Object.entries(JSON.parse(member.profile))
                  .filter(([k, v]) => !!v)
                  .map(([k, v]) => (
                    <p key={k}>
                      {k} · {String(v)}
                    </p>
                  ))}
              </details>
            )}
            {c.consent === 1 && (
              <button
                className="text"
                onClick={() => run('optout', { phone: c.phone })}
              >
                Opt out of offers
              </button>
            )}
          </div>
        )
      })}
    </>
  )
}
const labels = {
  offer: 'Opening offer',
  tournament: 'Tournament',
  menu: 'Coco Café menu (one item | price per line)',
  pc: 'PC games',
  ps5: 'PlayStation games',
  race: 'Racing titles',
  specs: 'PC specifications',
  cancellation: 'Cancellation and late arrivals',
  age: 'Age rules',
  feedback: 'Bonus per approved feedback (0 disables bonus)',
  social: 'Bonus per approved social task (0 disables bonus)',
  repeatVisit:
    'Return visit bonus, once per paid session day after the first (0 disables bonus)',
}
function Editor({ data, cfg }) {
  const [notice, set] = useState(''),
    [error, err] = useState(''),
    [busy, wait] = useState(false),
    [pictures, pics] = useState(cfg.images)
  async function save(e) {
    const form = dataOf(e),
      next = { ...cfg, rates: {}, demo: !!form.demo }
    for (const k of prices) next.rates[k] = +form[k]
    for (const k of Object.keys(labels))
      next[k] = configKeys.includes(k) ? +form[k] : form[k]
    wait(true)
    err('')
    try {
      await api('content', {
        cfg: next,
        staff: form.staff,
        alerts: form.alerts,
      })
      location.reload()
    } catch (e) {
      err(e.message)
      wait(false)
    }
  }
  async function upload(file, k) {
    if (!file) return
    set('')
    err('')
    wait(true)
    try {
      const r = await fetch('/api/ctrl?image=' + k, {
        method: 'POST',
        headers: { 'X-CTRL': 'site', 'Content-Type': file.type },
        body: file,
      })
      const v = await r.json()
      if (!r.ok) throw new Error(v.error)
      pics((x) => ({ ...x, [k]: v.url }))
      set('Saved the new photo.')
    } catch (e) {
      err(e.message)
    } finally {
      wait(false)
    }
  }
  return (
    <form onSubmit={save} className="editor">
      <h3>Website content</h3>
      <label className="check">
        <input type="checkbox" name="demo" defaultChecked={cfg.demo} />
        Policies pending owner review
      </label>
      <div className="fields">
        {Object.keys(labels)
          .filter((k) => !configKeys.includes(k))
          .map((k) => (
            <label key={k}>
              {labels[k]}
              <textarea
                name={k}
                defaultValue={cfg[k]}
                maxLength={3500}
                required
              />
            </label>
          ))}
      </div>
      <h3>Station rates in rupees</h3>
      <div className="fields">
        {prices.map((k) => {
          const g = group(k.replace('Happy', '').replace(/[0-9]/g, ''))
          return (
            <label key={k}>
              {g
                ? g[1] +
                  ' · ' +
                  minutes(parseInt(k.replace(/^\D+/, '')) || g[3][0]) +
                  (k.endsWith('Happy') ? ' · Happy' : ' · Standard')
                : k === 'unwindChair'
                  ? 'Full-day chair add-on · 20 min'
                  : k === 'unwind'
                    ? 'Full-day foot add-on · 15 min'
                    : k}
              <input
                type="number"
                min={1}
                name={k}
                required
                defaultValue={cfg.rates[k]}
              />
            </label>
          )
        })}
      </div>
      <h3>Coin rules</h3>
      <div className="fields">
        {configKeys.map((k) => (
          <label key={k}>
            {labels[k]}
            <input
              type="number"
              required
              name={k}
              min={k.endsWith('Cost') ? 1 : 0}
              defaultValue={cfg[k]}
            />
          </label>
        ))}
      </div>
      <h3>Staff access & notifications</h3>
      <label>
        Authorised staff sign-in emails, separated by commas
        <input name="staff" defaultValue={data.staff.join(', ')} />
      </label>
      <small>
        Staff sign in with a verified email. They can view customer records,
        settle bills and approve rewards.
      </small>
      <label>
        Booking alert email
        <input type="email" required name="alerts" defaultValue={data.alerts} />
      </label>
      <button disabled={busy} className="btn primary">
        Save website settings
      </button>
      <Notice error={error}>{notice}</Notice>
      <h3>Venue photos</h3>
      <p>
        Choose a JPG, PNG or WebP under 4 MB to replace a preview immediately.
      </p>
      <div className="fields">
        {photos.map((k) => (
          <label key={k}>
            {k}
            <img src={pictures[k] || photo(cfg, k)} alt={k} />
            <input
              type="file"
              disabled={busy}
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => upload(e.target.files[0], k)}
            />
          </label>
        ))}
      </div>
    </form>
  )
}
function MemberList({ members }) {
  const [query, setQuery] = useState('')
  const matches = members.filter((m) =>
    [m.name, m.email, m.phone]
      .join(' ')
      .toLowerCase()
      .includes(query.toLowerCase().trim()),
  )
  return (
    <>
      <h3>CTRL Coins members</h3>
      <p>Newest registrations first · Updates automatically</p>
      <label>
        Find a member
        <input
          type="search"
          placeholder="Name, email or phone"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {!matches.length && (
        <p>{query ? 'No matching members.' : 'No registrations yet.'}</p>
      )}
      {matches.map((m) => (
        <details key={m.uid} className="record">
          <summary>
            {m.name} · {m.balance} coins · Joined {stamp(m.created)}
          </summary>
          <p>
            {m.email} · {m.phone}
          </p>
          {Object.entries(JSON.parse(m.profile))
            .filter(([, v]) => !!v)
            .map(([k, v]) => (
              <p key={k}>
                {k} · {String(v)}
              </p>
            ))}
        </details>
      ))}
    </>
  )
}
function mailSummary(result) {
  if (result.emailed === undefined)
    return 'Check the email queue for pending messages.'
  const customer = result.emailed
    ? 'Customer email submitted for delivery.'
    : 'Customer email queued. Check Email queue or call the customer.'
  if (result.staffEmailed === undefined) return customer
  if (result.emailed && result.staffEmailed)
    return 'Customer and staff confirmations submitted for delivery.'
  return (
    customer +
    (result.staffEmailed
      ? ' Staff copy submitted for delivery.'
      : ' Staff copy queued. Check Email queue.')
  )
}
function FrontDesk(props) {
  const [bill, settle] = useState(null)
  const [tab, show] = useState('Bookings'),
    [data, set] = useState(null),
    [error, err] = useState(''),
    [editing, edit] = useState(null),
    [msg, notify] = useState(''),
    [date, filter] = useState(''),
    [q, search] = useState(''),
    [busy, wait] = useState(false),
    last = useRef(null),
    lock = useRef(false)
  async function load() {
    if (lock.current) {
      lock.current = 'again'
      return
    }
    lock.current = true
    try {
      const d = await api('board', { date: dayRef.current })
      set(d)
      err('')
    } catch (e) {
      err(e.message)
    } finally {
      const again = lock.current === 'again'
      lock.current = false
      if (again) load()
    }
  }
  const dayRef = useRef(date)
  useEffect(() => {
    dayRef.current = date
    load()
  }, [date, tab])
  useEffect(() => {
    let watching = true,
      t
    async function poll() {
      try {
        const changes = await api('changes')
        if (!watching) return
        if (
          !last.current ||
          JSON.stringify(last.current) !== JSON.stringify(changes)
        ) {
          const ids = new Set(last.current?.latest.map((r) => r.id))
          const added = changes.latest.filter(
            (r) => !ids.has(r.id) && r.rev === 1,
          )
          if (last.current && added.length)
            notify(
              added
                .map(
                  (r) =>
                    (r.status === 'Pending'
                      ? 'Booking awaiting approval · '
                      : 'New booking · ') +
                    r.id +
                    ' · ' +
                    r.day +
                    ' ' +
                    clock(r.start),
                )
                .join(' / '),
            )
          if (last.current && changes.memberCount > last.current.memberCount)
            notify('New CTRL Coins registration · Open Members to review.')
          last.current = changes
          await load()
        }
      } catch (e) {
        if (watching) err(e.message)
      } finally {
        if (watching) t = setTimeout(poll, 3500)
      }
    }
    poll()
    return () => {
      watching = false
      clearTimeout(t)
    }
  }, [])
  async function run(action, b) {
    wait(true)
    err('')
    notify('')
    try {
      const result = await api(action, b)
      notify(
        action === 'status' && ['Confirmed', 'Declined'].includes(result.status)
          ? 'Booking ' +
              result.status.toLowerCase() +
              '. ' +
              mailSummary(result)
          : 'Saved.',
      )
      await load()
    } catch (e) {
      err(e.message)
    } finally {
      wait(false)
    }
  }
  if (!data) return <Notice error={error}>Opening the dashboard…</Notice>
  const list = data.bookings.filter(
    (r) =>
      (!date || r.day === date) &&
      [r.name, r.phone, r.id, itemText(r.items)]
        .join(' ')
        .toLowerCase()
        .includes(q.toLowerCase()),
  )
  const waiting = data.bookings.filter((r) => r.status === 'Pending').length
  const pending = data.claims.filter((c) => c.status === 'Pending')
  return (
    <div className="board">
      <div className="tabs">
        {[
          'Bookings',
          'Reports',
          'Members',
          'Customers',
          'Sign-ups',
          'Rewards',
          'Email queue',
          ...(props.owner ? ['Settings'] : []),
        ].map((t) => (
          <button
            key={t}
            className={t === tab ? 'active' : ''}
            onClick={() => show(t)}
          >
            {t}
            {t === 'Bookings' && waiting > 0 && ' (' + waiting + ' pending)'}
            {t === 'Members' && ' (' + data.members.length + ')'}
            {t === 'Rewards' && pending.length
              ? ' (' + pending.length + ')'
              : ''}
          </button>
        ))}
      </div>
      <Notice error={error}>{msg}</Notice>
      <div className="panel">
        {tab === 'Members' && <MemberList members={data.members} />}
        {tab === 'Reports' && (
          <Reports data={data} date={date} filter={filter} />
        )}
        {bill && (
          <Checkout
            booking={bill}
            data={data}
            close={() => settle(null)}
            done={(message) => {
              settle(null)
              notify(message)
              load()
            }}
          />
        )}
        {tab === 'Bookings' && (
          <>
            <button className="text" onClick={() => settle({})}>
              <Coffee />
              Record café sale
            </button>
            <div className="row">
              <h3>Reservations ({list.length})</h3>
              <button className="btn primary" onClick={() => edit({})}>
                <Plus />
                Add booking
              </button>
            </div>
            {waiting > 0 && (
              <Notice>
                Pending requests hold their slots until you approve or decline.{' '}
                {date && 'Clear the date filter to review other days.'}
              </Notice>
            )}
            <div className="tools filters">
              <input
                type="search"
                value={q}
                placeholder="Search ID, name, phone or station"
                aria-label="Find booking"
                onChange={(e) => search(e.target.value)}
              />
              <input
                aria-label="Filter date"
                type="date"
                value={date}
                onChange={(e) => filter(e.target.value)}
              />
              <button className="text" onClick={() => filter('')}>
                Recent bookings
              </button>
              <button className="text" onClick={load}>
                Refresh
              </button>
            </div>
            {!date && data.bookings.length === 500 && (
              <small>
                Showing up to 500 bookings, pending first. Select a date to view
                its full schedule.
              </small>
            )}
            {!list.length && (
              <p>
                No bookings here yet. New reservations appear automatically.
              </p>
            )}
            {list.map((r) => (
              <div className="record" key={r.id}>
                <div className="row">
                  <b>
                    {dateLabel(r.day)} · {clock(r.start)} · {money(r.price)}
                  </b>
                  <strong>{r.status}</strong>
                </div>
                <p>
                  {r.name} · {r.phone} · {r.email}
                </p>
                <p>{itemText(r.items)}</p>
                {r.units && (
                  <small>
                    {r.status === 'Pending' ? 'On hold · ' : 'Assigned · '}
                    {r.units
                      .split(',')
                      .map(
                        (unit) =>
                          group(unit.slice(0, -1))[1] + ' ' + unit.slice(-1),
                      )
                      .join(' · ')}
                    <br />
                  </small>
                )}
                <small>
                  {r.id} · {r.source}
                </small>
                {r.status === 'Pending' && (
                  <div className="tools">
                    {['Confirmed', 'Declined'].map((status) => {
                      const approve = status === 'Confirmed'
                      const label = approve ? 'Approve' : 'Decline'
                      return (
                        <button
                          type="button"
                          key={status}
                          disabled={busy}
                          className={approve ? 'btn primary' : 'text'}
                          onClick={() => {
                            if (
                              confirm(
                                label +
                                  ' ' +
                                  r.name +
                                  '’s request for ' +
                                  dateLabel(r.day) +
                                  ' at ' +
                                  clock(r.start) +
                                  '? ' +
                                  (approve
                                    ? 'This confirms the booking and emails the customer and the lounge.'
                                    : 'This releases the slot and emails the customer.'),
                              )
                            )
                              run('status', { id: r.id, rev: r.rev, status })
                          }}
                        >
                          {label}
                        </button>
                      )
                    })}
                  </div>
                )}
                {r.status === 'Confirmed' && (
                  <div className="tools">
                    <button className="text" onClick={() => edit(r)}>
                      Edit
                    </button>
                    <button className="text" onClick={() => settle(r)}>
                      Take payment
                    </button>
                    {['Cancelled'].map((s) => (
                      <button
                        className="text"
                        disabled={busy}
                        key={s}
                        onClick={() => {
                          if (
                            confirm(
                              (s === 'Completed'
                                ? 'Confirm completed, paid visit'
                                : 'Cancel booking') +
                                ' ' +
                                r.id +
                                '?',
                            )
                          )
                            run('status', { id: r.id, status: s, rev: r.rev })
                        }}
                      >
                        {s === 'Completed' ? 'Complete visit' : 'Cancel'}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </>
        )}
        {tab === 'Customers' && <Customers data={data} run={run} />}
        {tab === 'Sign-ups' && (
          <>
            <h3>Launch sign-ups ({data.events.length})</h3>
            {data.events.map((r) => (
              <div className="record row" key={r.phone + r.event}>
                <div>
                  <b>
                    {r.event} · {r.name}
                  </b>
                  <p>
                    {r.email} · {r.phone}
                  </p>
                </div>
                <small>{stamp(r.created)}</small>
              </div>
            ))}
          </>
        )}
        {tab === 'Rewards' && (
          <>
            <h3>Reward requests</h3>
            <p>
              Verify visits and social activity. Apply coin credits through
              Record café sale using the member’s request ID.
            </p>
            {data.claims.map((r) => (
              <div className="record" key={r.id}>
                <strong>
                  {r.category} · {r.value} coins · {r.status}
                </strong>
                <p>
                  {r.name} · {r.phone} · {r.id}
                </p>
                <p>{r.detail}</p>
                <small>{stamp(r.created)}</small>
                {r.status === 'Pending' && (
                  <div className="tools">
                    {(r.value < 0 ? [false] : [true, false]).map((v) => (
                      <button
                        key={String(v)}
                        disabled={busy}
                        className="text"
                        onClick={() => {
                          if (
                            confirm((v ? 'Approve ' : 'Decline ') + r.id + '?')
                          )
                            run('review', { id: r.id, approve: v })
                        }}
                      >
                        {v ? 'Approve' : 'Decline'}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </>
        )}
        {tab === 'Email queue' && (
          <>
            <h3>Unsent notifications</h3>
            <p>
              {data.mailReady
                ? 'These emails are waiting to be sent. For a missing message, search the inbox and spam folder by booking ID before retrying.'
                : 'Email delivery is pending setup. These messages are saved for review.'}
            </p>
            {data.messages.map((r) => (
              <div key={r.id} className="record row">
                <div>
                  <b>{r.subject}</b>
                  <p>
                    {r.recipient} · {stamp(r.created)}
                  </p>
                </div>
                <button
                  className="text"
                  disabled={busy || !data.mailReady}
                  onClick={() => run('retry', { id: r.id })}
                >
                  Send
                </button>
              </div>
            ))}
          </>
        )}
        {tab === 'Settings' && props.owner && (
          <Editor data={data} cfg={props.cfg} />
        )}
      </div>
      {editing && (
        <Dialog label="Edit booking" wide close={() => edit(null)}>
          <div className="sectionPad">
            <Book
              staffMode
              cfg={props.cfg}
              existing={editing.id ? editing : null}
              onSave={(r) => {
                edit(null)
                notify('Saved ' + r.id + '. ' + mailSummary(r))
                load()
              }}
            />
          </div>
        </Dialog>
      )}
    </div>
  )
}
export function Staff(props) {
  return (
    <div className="wrap inside">
      <Title label="CTRL Sarjapura">
        Staff <em>dashboard.</em>
      </Title>
      {props.admin ? (
        <FrontDesk {...props} />
      ) : !props.signed ? (
        <div className="two">
          <Login {...props} />
        </div>
      ) : (
        <p>
          Only authorised lounge staff can access these records. Contact the
          site owner for access.
        </p>
      )}
      {props.signed && <Logout />}
    </div>
  )
}
