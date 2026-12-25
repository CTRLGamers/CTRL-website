import { useState, useEffect, useRef } from 'react'
import { CalendarDays, MessageCircle, X, MapPin } from 'lucide-react'
import { help, maps } from '../lib/catalog.mjs'
export async function api(action, body = {}) {
  const response = await fetch('/api/ctrl', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CTRL': 'site' },
    body: JSON.stringify({ ...body, action }),
  })
  const data = await response
    .json()
    .catch(() => ({ error: 'Session expired. Please refresh.' }))
  if (!response.ok || data.error)
    throw new Error(data.error || 'Please try again.')
  return data
}
export const track = (name, meta = {}) => {
  try {
    window.gtag?.('event', name, meta)
    window.fbq?.('trackCustom', name, meta)
  } catch {}
}
export function Analytics({ ga, pixel }) {
  const [choice, set] = useState(null)
  useEffect(() => {
    try {
      if (ga || pixel) set(localStorage.getItem('ctrl-stats') || 'ask')
    } catch {}
  }, [ga, pixel])
  useEffect(() => {
    if (choice !== 'yes') return
    const inject = (url) => {
      const s = document.createElement('script')
      s.async = true
      s.src = url
      document.head.append(s)
    }
    if (ga && !window.gtag) {
      window.dataLayer = window.dataLayer || []
      window.gtag = function () {
        window.dataLayer.push(arguments)
      }
      window.gtag('js', new Date())
      window.gtag('config', ga, {
        page_location: location.origin + location.pathname,
      })
      inject(
        'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ga),
      )
    }
    if (pixel && !window.fbq) {
      const f = function () {
        f.callMethod
          ? f.callMethod.apply(f, arguments)
          : f.queue.push(arguments)
      }
      f.queue = []
      f.push = f
      f.loaded = true
      f.version = '2.0'
      window.fbq = window._fbq = f
      f('init', pixel)
      f('track', 'PageView')
      inject('https://connect.facebook.net/en_US/fbevents.js')
    }
    const click = (e) => {
      const url = e.target.closest('a')?.href || ''
      if (url.includes('wa.me/')) track('whatsapp_click')
      if (url.startsWith('tel:')) track('call_click')
      if (url.startsWith(maps)) track('directions_click')
    }
    document.addEventListener('click', click)
    return () => document.removeEventListener('click', click)
  }, [choice, ga, pixel])
  const respond = (k) => {
    try {
      localStorage.setItem('ctrl-stats', k)
    } catch {}
    set(k)
  }
  return choice === 'ask' ? (
    <div className="analytics panel">
      <p>
        Allow analytics from Google and Meta to measure bookings, sign-ups and
        clicks?
      </p>
      <button className="text" onClick={() => respond('no')}>
        Decline
      </button>
      <button className="text" onClick={() => respond('yes')}>
        Allow analytics
      </button>
    </div>
  ) : null
}
export function BookingLink({
  plan = 'pro',
  d = 60,
  children = 'Book a session',
  style = 'primary',
}) {
  return (
    <a
      className={'btn ' + style}
      href={'/book?plan=' + plan + '&duration=' + d}
    >
      <CalendarDays />
      {children}
    </a>
  )
}
export const Directions = () => (
  <a className="text" target="_blank" rel="noreferrer" href={maps}>
    <MapPin />
    Get directions
  </a>
)
export const Chat = ({ id, small }) => (
  <a
    className={small ? 'helpmini' : 'text'}
    href={help(id)}
    target="_blank"
    rel="noreferrer"
    aria-label={id ? 'Problem with your booking?' : 'Need help? Chat with us'}
  >
    <MessageCircle />
    {!small && (id ? 'Problem with your booking?' : 'Need help? Chat with us')}
  </a>
)
export function Dialog({ close, children, label, wide = false }) {
  const ref = useRef()
  useEffect(() => {
    const el = ref.current
    el.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      el.close()
      document.body.style.overflow = ''
    }
  }, [])
  return (
    <dialog
      className={wide ? 'wide' : ''}
      ref={ref}
      onCancel={close}
      aria-label={label}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="interior">
        <button
          type="button"
          aria-label="Close"
          className="close circle"
          onClick={close}
        >
          <X />
        </button>
        {children}
      </div>
    </dialog>
  )
}
export const Notice = ({ error, children }) =>
  error || children ? (
    <p role="status" className={'notice ' + (error ? 'err' : '')}>
      {error || children}
    </p>
  ) : null
export const Title = ({ label, children }) => (
  <div className="title">
    <div className="eyebrow">{label}</div>
    <h2>{children}</h2>
  </div>
)
export function ContactFields({ person = {}, profile = false }) {
  return (
    <div className="fields">
      <label className="full">
        Full name
        <input
          name="name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={80}
          defaultValue={person.name || person.fullName || ''}
        />
      </label>
      <label>
        Mobile number
        <input
          type="tel"
          name="phone"
          required
          readOnly={profile && !!person.phone}
          defaultValue={person.phone}
          placeholder="+91"
          autoComplete="tel"
          maxLength={18}
        />
      </label>
      <label>
        Email address
        <input
          type="email"
          name="email"
          autoComplete="email"
          readOnly={profile && !!person.email}
          required
          defaultValue={person.email}
          maxLength={180}
        />
      </label>
    </div>
  )
}
export function Consent() {
  return (
    <>
      <label className="check">
        <input type="checkbox" name="consent" />
        Send me CTRL offers and updates on WhatsApp
      </label>
      <small>
        Optional.{' '}
        <a className="inline" href="/policies#optout" target="_blank">
          Privacy & opt-out
        </a>
      </small>
    </>
  )
}
export function dataOf(e) {
  e.preventDefault()
  const data = Object.fromEntries(new FormData(e.currentTarget))
  return { ...data, consent: !!data.consent }
}
export const stamp = (s) =>
  new Date(s).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  })
