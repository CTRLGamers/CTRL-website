import { useState, useEffect } from 'react'
import { Mail, Smartphone, ArrowRight, LogOut } from 'lucide-react'
import { api, Notice } from './common'

export function Logout() {
  const [error, err] = useState('')
  return (
    <>
      <button
        className="text"
        onClick={async () => {
          try {
            await api('signout')
            location.assign('/')
          } catch (e) {
            err(e.message)
          }
        }}
      >
        <LogOut />
        Sign out
      </button>
      <Notice error={error} />
    </>
  )
}
export function Login({ canText, canSignIn, page, link, contact, preview }) {
  const [method, methodSet] = useState(
      link || (page !== 'staff' && !canSignIn && canText ? 'phone' : 'email'),
    ),
    [target, set] = useState(contact || ''),
    [sent, stage] = useState(false),
    [busy, wait] = useState(false),
    [err, error] = useState(''),
    [remaining, count] = useState(0)
  const mobile = method === 'phone',
    unavailable = mobile ? !canText : !canSignIn
  useEffect(() => {
    if (remaining > 0) {
      const t = setTimeout(() => count((n) => n - 1), 1000)
      return () => clearTimeout(t)
    }
  }, [remaining])
  async function run(code) {
    if (busy || unavailable) return
    wait(true)
    error('')
    try {
      await api(code ? 'verify' : 'send', {
        method,
        code,
        contact: target,
        link: !!link,
        staff: page === 'staff',
      })
      if (code) location.reload()
      else {
        stage(true)
        count(60)
      }
    } catch (e) {
      error(e.message)
    } finally {
      wait(false)
    }
  }
  return (
    <form
      className="panel login"
      onSubmit={(e) => {
        e.preventDefault()
        run(sent ? e.currentTarget.elements.code.value : undefined)
      }}
    >
      <h3>
        {link
          ? 'Link ' + (mobile ? 'mobile' : 'email')
          : page === 'staff'
            ? 'Staff sign-in'
            : 'Sign in or join'}
      </h3>
      {!link && page !== 'staff' && (
        <div className="tabs">
          {[
            ['email', 'Email', Mail],
            ['phone', 'Mobile', Smartphone],
          ].map(([k, n, Icon]) => (
            <button
              key={k}
              type="button"
              aria-pressed={method === k}
              disabled={busy}
              className={method === k ? 'active' : ''}
              onClick={() => {
                if (method !== k) {
                  stage(false)
                  methodSet(k)
                  set('')
                  error('')
                  count(0)
                }
              }}
            >
              <Icon />
              {n}
            </button>
          ))}
        </div>
      )}
      {!sent ? (
        <>
          <label>
            {mobile ? 'Indian mobile number' : 'Email address'}
            <input
              required
              disabled={unavailable}
              type={mobile ? 'tel' : 'email'}
              placeholder={mobile ? '+91 98765 43210' : 'you@example.com'}
              autoComplete={mobile ? 'tel' : 'email'}
              value={target}
              readOnly={!!link}
              maxLength={mobile ? 18 : 180}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <small>
            {preview
              ? 'Sign-in is unavailable in this preview.'
              : unavailable
                ? mobile
                  ? 'Mobile codes are not available yet.'
                  : 'Email codes are not available yet.'
                : link
                  ? 'Verify this contact to use both sign-in methods with the same balance.'
                  : 'We’ll send a one-time code to verify it’s you.'}
          </small>
        </>
      ) : (
        <>
          <p>
            Enter the code sent to <b>{target}</b>.
          </p>
          <label>
            One-time code
            <input
              name="code"
              required
              autoFocus
              pattern="[0-9]{6,10}"
              maxLength={10}
              inputMode="numeric"
              autoComplete="one-time-code"
            />
          </label>
          <div className="row">
            <button
              type="button"
              className="text"
              disabled={busy || remaining > 0}
              onClick={() => run()}
            >
              Resend {remaining > 0 ? remaining + 's' : ''}
            </button>
            {!link && (
              <button
                type="button"
                className="text"
                disabled={busy}
                onClick={() => {
                  stage(false)
                  error('')
                }}
              >
                Change {mobile ? 'number' : 'email'}
              </button>
            )}
          </div>
        </>
      )}
      {unavailable && !link && page !== 'staff' && (
        <a className="text" href="/book">
          Continue as a guest →
        </a>
      )}
      <Notice error={err} />
      <button className="btn primary" disabled={busy || unavailable}>
        {busy ? 'Please wait…' : sent ? 'Verify code' : 'Send code'}
        <ArrowRight />
      </button>
    </form>
  )
}
