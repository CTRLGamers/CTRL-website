'use client'
import MusicButton from './music'
import { useState, useEffect } from 'react'
import { Logout } from './login'
import {
  Menu,
  X,
  CalendarDays,
  CalendarClock,
  MapPin,
  Play,
  Gamepad2,
  Flag,
  Monitor,
  ChevronRight,
  ChevronLeft,
  Coins,
  UserRound,
  CircleDot,
  Clock,
  Phone,
  Mail,
  Coffee,
  Armchair,
  Laptop,
  Trophy,
  Gift,
  MessageCircle,
} from 'lucide-react'
import { Word, Ribbon } from './word'
import {
  BookingLink,
  Dialog,
  Chat,
  Directions,
  ContactFields,
  Consent,
  Notice,
  Title,
  Analytics,
  track,
  api,
  dataOf,
} from './common'
import {
  untilOpening,
  help,
  address,
  coinPolicy,
  maps,
  insta,
  photo,
  money,
  group,
  groups,
  minutes,
  rate,
} from '../lib/catalog.mjs'
import { Book, Receipt } from './booking'
import { Account, Staff } from './members'
const places = [
  [
    'pc',
    'Gaming PCs',
    '4 Pro PCs at 300Hz · 1 Standard PC at 100Hz',
    'pro',
    Monitor,
  ],
  ['ps5', 'PlayStation 5', '4K HDR · DualSense · Couch co-op', 'ps', Gamepad2],
  ['race', 'Sim racing', '2 simulators · Triple-screen cockpits', 'sim', Flag],
  [
    'desk',
    'Co-working',
    'Wi-Fi · Power at each desk · Conference TV',
    'desk',
    Laptop,
  ],
  [
    'reset',
    'Recovery lounge',
    'Massage chair · Foot massager',
    'chair',
    Armchair,
  ],
  ['cafe', 'Coco Café', 'Coffee, chai and a bite between rounds', '', Coffee],
  [
    'pool',
    'Pool table',
    'Blue felt, a full rack and an hour to settle the score.',
    'pool',
    CircleDot,
  ],
  [
    'hero',
    'The lounge',
    'Meet your squad at CTRL, Sarjapura.',
    'pool',
    CircleDot,
  ],
]
function useAfterOpening(alreadyOpened) {
  const [opened, update] = useState(alreadyOpened)
  useEffect(() => {
    if (opened) return
    let timer
    function check() {
      clearTimeout(timer)
      const ms = untilOpening()
      if (!ms) update(true)
      else timer = setTimeout(check, Math.min(ms, 86400000))
    }
    check()
    document.addEventListener('visibilitychange', check)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [opened])
  return opened
}
const tagline = 'Opening Friday, 1 January 2027, 12 noon'
function Strip({ opened }) {
  const [seconds, set] = useState(null)
  useEffect(() => {
    if (opened) return
    const run = () => set(Math.ceil(untilOpening() / 1000))
    run()
    const id = setInterval(run, 1000)
    return () => clearInterval(id)
  }, [opened])
  const pad = (n) => String(Math.floor(n)).padStart(2, '0')
  return (
    <a className="strip" href="/launch">
      <span>
        <CalendarClock />
        {opened ? 'Open daily, 10 am to midnight' : tagline}
      </span>
      {!opened && seconds > 0 && (
        <strong>
          {pad(seconds / 86400)}d {pad((seconds / 3600) % 24)}h{' '}
          {pad((seconds / 60) % 60)}m {pad(seconds % 60)}s
        </strong>
      )}
      <b>Events</b>
    </a>
  )
}
function Header({ page }) {
  const [open, set] = useState(false),
    [hash, hashSet] = useState('')
  useEffect(() => {
    const update = () => {
      const sections = [
        'stations',
        'lounge',
        'cafe',
        'pricing',
        'contact',
      ].filter(
        (k) => document.getElementById(k)?.getBoundingClientRect().top <= 145,
      )
      hashSet(sections.pop() || '')
    }
    update()
    window.addEventListener('scroll', update)
    return () => window.removeEventListener('scroll', update)
  }, [])
  return (
    <header className="solid">
      <div className="wrap topbar">
        <a className="brand" href="/" aria-label="CTRL home">
          <img className="logo" src="/media/ctrl.svg" alt="CTRL" />
        </a>
        <nav className={open ? 'open' : ''} onClick={() => set(false)}>
          {[
            ['', 'Home'],
            ['stations', 'Stations'],
            ['lounge', 'Lounge'],
            ['cafe', 'Coco Café'],
            ['pricing', 'Pricing'],
            ['coins', 'CTRL Coins'],
            ['contact', 'Contact'],
          ].map(([k, l]) => (
            <a
              key={k}
              aria-current={
                (page === 'coins' && k === 'coins') || (!page && hash === k)
                  ? 'location'
                  : undefined
              }
              href={k === 'coins' ? '/coins' : k ? '/#' + k : '/'}
            >
              {l}
            </a>
          ))}
          <a className="mobileonly" href="/launch">
            Events
          </a>
        </nav>
        <div className="tools">
          {page !== 'staff' && <MusicButton />}
          <a
            className="circle user"
            href="/coins"
            aria-label="Your profile"
            title="My profile"
          >
            <UserRound />
          </a>
          {page !== 'book' ? <BookingLink /> : <Chat />}
          <button
            id="toggle"
            aria-expanded={open}
            aria-label="Menu"
            onClick={() => set(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  )
}
function Footer({ page, admin, opened }) {
  return (
    <>
      <footer id="contact">
        <div className="wrap contactgrid">
          <div>
            <img className="footlogo" src="/media/ctrl.svg" alt="CTRL" />
            <p>Gamers & Creators Lounge</p>
            <p>Open daily from 10 am to midnight.</p>
            {!opened && <p>Opening day starts at noon.</p>}
          </div>
          <div>
            <h3>Find us</h3>
            <a className="addr" href={maps} target="_blank" rel="noreferrer">
              {address}
            </a>
            <Directions />
          </div>
          <div>
            <h3>Get in touch</h3>
            <Chat />
            <a href="tel:+919999912509">
              <Phone />
              +91 99999 12509
            </a>
            <a href="mailto:ctrl.sarjapura@gmail.com">
              <Mail />
              ctrl.sarjapura@gmail.com
            </a>
            <a href={insta} target="_blank" rel="noreferrer">
              @ctrl_sarjapura
            </a>
          </div>
        </div>
        <div className="wrap footrow">
          <small>© CTRL Sarjapura</small>
          <a href="/confirmation">Find booking</a>
          <a href="/launch">Events</a>
          <a href="/policies">Terms & privacy</a>
          <a href="/policies#optout">Opt out</a>
          <a href="/staff">Staff {admin ? 'dashboard' : 'sign-in'}</a>
        </div>
      </footer>
      {!['book', 'confirmation', 'staff'].includes(page) && (
        <div className="dock">
          <BookingLink>Book Now</BookingLink>
          <Chat small />
        </div>
      )}
    </>
  )
}
function Gallery({ cfg, i, set }) {
  const [k, name, desc, g, Icon] = places[i]
  return (
    <Dialog close={() => set(null)} wide label="Lounge tour">
      <img className="galleryPhoto" src={photo(cfg, k)} alt={name} />
      <div className="sectionPad">
        <div className="row">
          <h3>{name}</h3>
          <div className="tools">
            <button
              className="circle"
              aria-label="Previous photo"
              onClick={() => set((i + places.length - 1) % places.length)}
            >
              <ChevronLeft />
            </button>
            <button
              className="circle"
              aria-label="Next photo"
              onClick={() => set((i + 1) % places.length)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
        <p>{desc}</p>
        {k === 'pc' && <p>{cfg.specs}</p>}
        {k === 'cafe' ? (
          <MenuList cfg={cfg} />
        ) : (
          <>
            <p>{cfg[k]}</p>
            <BookingLink plan={g} d={group(g)[3][0]}>
              Book {k === 'hero' ? 'pool' : name}
            </BookingLink>
          </>
        )}
        {illustration(cfg, k) && <small>Equipment illustration</small>}
      </div>
    </Dialog>
  )
}
function MenuList({ cfg }) {
  const sections = new Map()
  for (const line of cfg.menu.split('\n').filter((s) => s.trim())) {
    const [text, value] = line.split('|')
    const pos = text.indexOf(' / ')
    const heading = pos < 0 ? 'Café favourites' : text.slice(0, pos)
    if (!sections.has(heading)) sections.set(heading, [])
    sections.get(heading).push([pos < 0 ? text : text.slice(pos + 3), value])
  }
  return (
    <div className="menuList">
      <p className="veg">● 100% pure veg · Order at the counter</p>
      <p className="treat">
        On Saturdays and Sundays, spend ₹799 on food and drinks and get a warm
        brownie with ice cream free.
      </p>
      {[...sections].map(([heading, rows], i) => (
        <details key={heading} open={i === 0}>
          <summary>{heading}</summary>
          {rows.map(([text, value], j) => {
            const [name, ...info] = text.split(' · ')
            return (
              <div key={j} className="row">
                <span>
                  {name}
                  {info.length > 0 && <small>{info.join(' · ')}</small>}
                </span>
                <strong>{money(value)}</strong>
              </div>
            )
          })}
        </details>
      ))}
    </div>
  )
}
function illustration(cfg, k) {
  return !cfg.images[k] && ['cafe', 'reset', 'pc', 'ps5', 'race'].includes(k)
}
const tour = [7, 6, 3]
function Home({ cfg }) {
  const [current, slide] = useState(0)
  const [picture, caption] = places[tour[current]]

  const [gallery, set] = useState(null)
  const [room, roomSet] = useState(3)
  const [key, name, desc, g] = places[room]
  return (
    <>
      <div id="boot" aria-hidden="true">
        <div>
          <img className="logo" src="/media/ctrl.svg" alt="" />
          <div className="loader">
            <i />
          </div>
        </div>
      </div>
      <section className="hero">
        <div className="scene">
          <img
            className="art"
            data-photo={picture}
            key={picture}
            src={photo(cfg, picture)}
            alt={caption}
            fetchPriority="high"
          />
          <div className="dust">
            {Array.from({ length: 26 }, (_, i) => (
              <i
                key={i}
                style={{
                  '--x': ((i * 33.7) % 100) + '%',
                  '--y': ((i * 17.3) % 100) + '%',
                  '--d': 1 + (i % 3) + 'px',
                  '--speed': 6 + (i % 4) + 's',
                  '--start': -i * 0.78 + 's',
                }}
              />
            ))}
          </div>
        </div>
        <div className="wrap intro">
          <div className="pitch">
            <div className="launch">
              <MapPin /> Sarjapura, Bengaluru
            </div>
            <div className="wordmark" aria-label="Take CTRL">
              <Word />
            </div>
            <p className="sub">
              Gamers <span>&</span> Creators Lounge
            </p>
            <h1 className="sr">
              Gaming Café & Co-working Space in Sarjapura, Bengaluru
            </h1>
            <p className="lead">
              Play on high-refresh PCs, race in the simulators or challenge your
              squad to PS5 and pool.
            </p>
            <div className="actions">
              <BookingLink>Book a session</BookingLink>
              <button className="btn glass" onClick={() => set(tour[current])}>
                <Play />
                Lounge tour
              </button>
            </div>
          </div>
          <div className="hero-bottom">
            <a className="scroll" href="#stations">
              <span className="mouse" />
              Scroll to explore
            </a>
            <div className="slideControls">
              <span aria-live="polite">
                <b>0{current + 1}</b> / 03　{caption}
              </span>
              <button
                className="circle"
                aria-label="Previous space"
                onClick={() => slide((current + 2) % 3)}
              >
                <ChevronLeft />
              </button>
              <button
                className="circle"
                aria-label="Next space"
                onClick={() => slide((current + 1) % 3)}
              >
                <ChevronRight />
              </button>
            </div>
          </div>
        </div>
      </section>
      <div className="games">
        <div className="crawl">
          <Ribbon />
          <div aria-hidden="true">
            <Ribbon />
          </div>
        </div>
      </div>
      <section className="wrap block" id="stations">
        <Title label="Gaming stations">
          Choose your <em>setup.</em>
        </Title>
        <div className="cards">
          {places.slice(0, 3).map(([k, n, s, id, Icon], i) => (
            <article
              key={k}
              className="station"
              style={{ '--accent': 'var(--c' + i + ')' }}
            >
              <button
                className="shot"
                aria-label={'View ' + n}
                onClick={() => set(i)}
              >
                <img src={photo(cfg, k)} alt={n} />
                {illustration(cfg, k) && (
                  <small className="illustration">Illustration</small>
                )}
              </button>
              <div className="sectionPad">
                <h3>
                  <Icon />
                  {n}
                </h3>
                <p>{s}</p>
                <details>
                  <summary>Games & equipment</summary>
                  <p>
                    {i === 0
                      ? cfg.specs
                      : i === 1
                        ? '4K HDR screen, DualSense controllers and surround audio.'
                        : 'Force-feedback wheel and load-cell pedals.'}
                  </p>
                  <p>{cfg[k]}</p>
                </details>
                <div className="row">
                  <strong>
                    From{' '}
                    {money(cfg.rates[(id === 'pro' ? 'am' : id) + 'Happy'])} /{' '}
                    {minutes(group(id)[3][0])}
                  </strong>
                  <BookingLink
                    plan={id === 'pro' ? 'am' : id}
                    d={group(id)[3][0]}
                    style="rim"
                  >
                    Book
                  </BookingLink>
                </div>
              </div>
            </article>
          ))}
        </div>
        <div className="poolbar">
          <button className="shot" onClick={() => set(6)}>
            <img
              loading="lazy"
              src={photo(cfg, 'pool')}
              alt="View the pool table"
            />
          </button>
          <div>
            <h3>Pool table</h3>
            <p>
              Play a frame between matches. From {money(cfg.rates.poolHappy)}{' '}
              per 30 minutes.
            </p>
          </div>
          <BookingLink plan="pool" d={30} style="rim">
            Book pool
          </BookingLink>
        </div>
      </section>
      <section className="band" id="lounge">
        <div className="wrap block">
          <Title label="Inside CTRL">
            Beyond the <em>game.</em>
          </Title>
          <div className="split">
            <div>
              <div className="tabs">
                {places.slice(3, 6).map(([, n, , id, Icon], i) => (
                  <button
                    key={n}
                    className={room === i + 3 ? 'active' : ''}
                    onClick={() => roomSet(i + 3)}
                  >
                    <Icon />
                    {n}
                  </button>
                ))}
              </div>
              <h3>{name}</h3>
              <p>{desc}</p>
              {room === 5 ? (
                <a className="btn rim" href="/#cafe">
                  View café menu
                </a>
              ) : (
                <div className="actions">
                  <BookingLink plan={g} d={group(g)[3][0]}>
                    Book {room === 3 ? 'a desk' : 'a chair'}
                  </BookingLink>
                  {room === 4 && (
                    <BookingLink plan="foot" d={15} style="rim">
                      Foot massager
                    </BookingLink>
                  )}
                </div>
              )}
            </div>
            <button className="shot" onClick={() => set(room)}>
              <img key={key} loading="lazy" src={photo(cfg, key)} alt={name} />
              {illustration(cfg, key) && (
                <small className="illustration">Illustration</small>
              )}
            </button>
          </div>
        </div>
      </section>
      <section className="wrap block" id="cafe">
        <Title label="Food & drinks">
          Coco <em>Café.</em>
        </Title>
        <MenuList cfg={cfg} />
      </section>
      <section className="wrap block" id="pricing">
        <Title label="Session pricing">
          Pick your <em>pass.</em>
        </Title>
        <p>
          Happy hours run Monday to Friday, 10 am–5 pm IST. Start before 5 pm
          and keep the lower rate for your whole session, even if it ends later.
          Standard rates apply from 5 pm and all weekend.
        </p>
        <div className="tariffs">
          <div>
            <span>Gaming & recovery</span>
            <b>Happy hours</b>
            <b>Standard</b>
          </div>
          {groups
            .filter(([id]) => id !== 'desk')
            .flatMap(([id, name, , ds]) =>
              (id === 'sim' ? ds : [ds[0]]).map((d) => (
                <a key={id + d} href={'/book?plan=' + id + '&duration=' + d}>
                  <span>
                    {name}
                    <small>{minutes(d)}</small>
                  </span>
                  <b>
                    {money(
                      cfg.rates[
                        (id === 'sim' && d === 60 ? 'sim60' : id) + 'Happy'
                      ],
                    )}
                  </b>
                  <b>{money(rate(cfg, id, d))}</b>
                </a>
              )),
            )}
        </div>
        <a className="treat" href="/book?plan=pro&duration=180&bundle=1">
          <strong>Happy hour gamer bundle · {money(cfg.rates.bundle)} ↗</strong>
          <br />3 hours on a 300Hz Pro PC with a free Classic Cold Coffee. Start
          during weekday happy hours.
        </a>
        <h3>Co-working passes</h3>
        <p>
          10 am to midnight · Daily cap of 10 hours. High-speed Wi-Fi, ergonomic
          seating, power backup and a quiet zone.
        </p>
        <div className="cards">
          {[
            [60, 'Drop-in hourly', 'One hour at a desk.'],
            [
              240,
              'Happy Hour Sprint',
              'Start during weekday happy hours and stay up to 4 hours. Includes a hot masala chai or Americano.',
            ],
            [
              600,
              'Full-Day Work Pass',
              'Up to 10 hours with ₹200 in redeemable Coco Café credit.',
            ],
          ].map(([d, n, s]) => (
            <div
              className={'panel pass ' + (d === 240 ? 'featured' : '')}
              key={d}
            >
              <h3>{n}</h3>
              <p>{s}</p>
              <div className="price">{money(rate(cfg, 'desk', d))}</div>
              <BookingLink plan="desk" d={d} style="rim">
                Book a desk
              </BookingLink>
            </div>
          ))}
        </div>
        <p>
          Work &amp; Unwind · With a full-day pass, choose a 15-minute foot
          massage for {money(cfg.rates.unwind)} (regular {money(cfg.rates.foot)}
          ) or a 20-minute full-body zero-gravity chair massage for{' '}
          {money(cfg.rates.unwindChair)} (regular {money(cfg.rates.chair)}).
        </p>
        <details>
          <summary>How booking works</summary>
          <p>
            Choose a station and duration. For groups, add more stations and
            pick a time when all are free.
          </p>
          <p>
            Enter your contact details and select Request booking. Save your ID.
            Staff will hold your slot during review. Wait for confirmation
            before visiting. You can{' '}
            <a className="inline" href="/confirmation">
              look up your booking
            </a>{' '}
            with that ID.
          </p>
          <p>
            To earn CTRL Coins, complete your{' '}
            <a href="/coins" className="inline">
              member profile
            </a>{' '}
            before your visit.
          </p>
        </details>
      </section>
      <div className="rewardband">
        <div className="wrap">
          <div>
            <div className="launch">
              <Coins />
              Member rewards
            </div>
            <h2>
              Earn <em>CTRL Coins.</em>
            </h2>
            <p>Earn 10 coins for every ₹100 paid. {coinPolicy}</p>
          </div>
          <a className="btn primary" href="/coins">
            Join CTRL Coins
          </a>
        </div>
      </div>
      {gallery !== null && <Gallery cfg={cfg} i={gallery} set={set} />}
    </>
  )
}
function Event({ event, cfg, person, opened }) {
  const [done, ok] = useState(false),
    [busy, set] = useState(false),
    [error, err] = useState('')
  async function submit(e) {
    const data = dataOf(e)
    set(true)
    err('')
    try {
      await api('signup', { ...data, event })
      ok(true)
      track('sign_up', { method: event })
    } catch (e) {
      err(e.message)
    } finally {
      set(false)
    }
  }
  return (
    <div className="panel">
      <h3>
        {event === 'Offer' ? <Gift /> : <Trophy />}
        {event === 'Offer'
          ? opened
            ? 'Offers'
            : 'Opening offer'
          : 'Tournament'}
      </h3>
      <p className="flow">{event === 'Offer' ? cfg.offer : cfg.tournament}</p>
      {done ? (
        <Notice>
          You’re on the {event.toLowerCase()} list. Keep this page handy for
          updates.
        </Notice>
      ) : (
        <form onSubmit={submit}>
          <ContactFields person={person} />
          <Consent />
          <Notice error={error} />
          <button disabled={busy} className="btn primary">
            {busy
              ? 'Saving…'
              : event === 'Offer'
                ? 'Join the offer list'
                : 'Join the tournament list'}
          </button>
        </form>
      )}
    </div>
  )
}
function Launch(props) {
  const { opened } = props
  const [url, set] = useState('')
  useEffect(() => set(window.location.origin + '/launch'), [])
  return (
    <div className="wrap inside">
      <Title label="Sarjapura, Bengaluru">
        {opened ? (
          <>
            Lounge <em>events.</em>
          </>
        ) : (
          <>
            Opening <em>day.</em>
          </>
        )}
      </Title>
      <h3>{opened ? 'Open daily, 10 am to midnight' : tagline}</h3>
      <div className="actions">
        <Directions />
        <a
          className="text"
          href={
            'https://wa.me/?text=' +
            encodeURIComponent('Join me at CTRL Sarjapura! ' + url)
          }
          target="_blank"
          rel="noreferrer"
        >
          <MessageCircle />
          Share on WhatsApp
        </a>
      </div>
      <div className="two">
        {['Offer', 'Tournament'].map((event) => (
          <Event
            key={event}
            event={event}
            cfg={props.cfg}
            person={props.bookingContact || props}
            opened={opened}
          />
        ))}
      </div>
      <h3>Frequently asked questions</h3>
      {[
        [
          'When can I play?',
          opened
            ? 'You can book daily between 10 am and midnight IST.'
            : 'Sessions start at noon on 1 January 2027. Regular hours are 10 am to midnight every day. All times are in Bengaluru.',
        ],
        [
          'Does signing up reserve a station?',
          'The lists are for event updates. Use Book a session to request a time and wait for staff approval.',
        ],
        [
          'Can we book as a group?',
          'Yes. Add different station types, set the quantities and pick a start time when they are all free.',
        ],
        ['How do I pay?', 'Pay at the lounge counter when you arrive.'],
      ].map(([q, a]) => (
        <details key={q}>
          <summary>{q}</summary>
          <p>{a}</p>
        </details>
      ))}
    </div>
  )
}
function Policies({ cfg, ga, pixel }) {
  const [msg, set] = useState(''),
    [error, err] = useState('')
  return (
    <section className="wrap inside narrow">
      <Title label="Before you visit">
        Lounge <em>policies.</em>
      </Title>
      {cfg.demo && (
        <small>Check the latest terms with the lounge before your visit.</small>
      )}
      <h3>Booking terms</h3>
      <p>
        Your booking ID lets you track your request. We hold your slot until
        staff approve or decline it. Your booking is confirmed only after staff
        approval. All times are in India Standard Time. Pay the displayed total
        at the lounge counter. Keep your booking reference private.
      </p>
      <h3>Cancellation & late arrival</h3>
      <p className="flow">{cfg.cancellation}</p>
      <h3>Age rules</h3>
      <p className="flow">{cfg.age}</p>
      <h3>CTRL Coins</h3>
      <p>
        Sign in and complete your profile before your visit. You earn 10 coins
        for each full ₹100 paid per bill, after credit. {coinPolicy} Coins
        unlock at midnight IST after you earn them and can only be used at Coco
        Café. Reserve credit in your wallet and show the request ID at checkout.
        You can release unused credit in your wallet.
        {!cfg.feedback &&
          !cfg.social &&
          !cfg.repeatVisit &&
          ' Only purchases earn coins right now.'}
      </p>
      <h3>Privacy</h3>
      <p>
        CTRL stores your contact details, selected stations, visit dates,
        sign-up source and communication choices for reservations and event
        administration. Your member profile also stores age, category, games,
        submitted profile links and optional location details. Authorised staff
        can access these records to run the lounge and process rewards. Booking
        notices may use an email delivery provider.
      </p>
      <p>
        CTRL records when you opt in to WhatsApp offers. We exclude opted-out
        numbers from marketing. Use the form below to stop offers, or contact
        ctrl.sarjapura@gmail.com for access, correction or deletion requests.
      </p>
      {(ga || pixel) && (
        <>
          <p>
            With permission, we use Google Analytics and Meta Pixel to measure
            site activity.
          </p>
          <button
            className="text"
            onClick={() => {
              localStorage.removeItem('ctrl-stats')
              location.reload()
            }}
          >
            Change analytics preference
          </button>
        </>
      )}
      <form
        className="panel"
        id="optout"
        onSubmit={async (e) => {
          const data = dataOf(e)
          err('')
          try {
            await api('optout', data)
            set('This number is excluded from WhatsApp offers.')
          } catch (e) {
            err(e.message)
          }
        }}
      >
        <h3>Stop WhatsApp offers</h3>
        <label>
          Mobile number
          <input type="tel" name="phone" required placeholder="+91" />
        </label>
        <Notice error={error}>{msg}</Notice>
        <button className="btn rim">Opt out</button>
      </form>
    </section>
  )
}
export default function Screen(props) {
  const opened = useAfterOpening(props.alreadyOpened)
  const { page } = props,
    View =
      {
        book: Book,
        launch: Launch,
        policies: Policies,
        staff: Staff,
        coins: Account,
        confirmation: Receipt,
      }[page] || Home
  return (
    <>
      {!props.online && (
        <div className="offline" role="status">
          {props.expired ? (
            <>
              Your session has expired. Sign out to continue. <Logout />
            </>
          ) : (
            <>
              Booking services are temporarily unavailable.{' '}
              <a href={help()}>Contact the lounge</a>
            </>
          )}
        </div>
      )}
      {!page && <Strip opened={opened} />}
      <Header {...props} />
      <main>
        <View {...props} opened={opened} />
      </main>
      <Footer {...props} opened={opened} />
      {!['staff', 'coins', 'confirmation'].includes(page) && (
        <Analytics ga={props.ga} pixel={props.pixel} />
      )}
    </>
  )
}
