import { useState, useEffect } from 'react'
import { ArrowRight, LogOut } from 'lucide-react'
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
export function Login({ canSignIn, page, preview }) {
  const [target, set] = useState(''),
    [sent, stage] = useState(false),
    [busy, wait] = useState(false),
    [err, error] = useState(''),
    [remaining, count] = useState(0)
  useEffect(() => {
    if (remaining > 0) {
      const t = setTimeout(() => count((n) => n - 1), 1000)
      return () => clearTimeout(t)
    }
  }, [remaining])
  async function run(code) {
    if (busy || !canSignIn) return
    wait(true)
    error('')
    try {
      await api(code ? 'verify' : 'send', {
        method: 'email',
        code,
        contact: target.trim(),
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
      <h3>{page === 'staff' ? 'Staff sign-in' : 'Sign in or join'}</h3>
      {!sent ? (
        <>
          <label>
            Email address
            <input
              name="email"
              required
              disabled={!canSignIn || busy}
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              value={target}
              maxLength={180}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <small>
            {preview
              ? 'Sign-in is unavailable in this preview.'
              : !canSignIn
                ? 'Email sign-in is not available yet.'
                : 'We’ll email you a one-time sign-in code.'}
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
            <button
              type="button"
              className="text"
              disabled={busy}
              onClick={() => {
                stage(false)
                error('')
              }}
            >
              Change email
            </button>
          </div>
        </>
      )}
      {!canSignIn && page !== 'staff' && (
        <a className="text" href="/book">
          Continue as a guest →
        </a>
      )}
      <Notice error={err} />
      <button className="btn primary" disabled={busy || !canSignIn}>
        {busy ? 'Please wait…' : sent ? 'Verify code' : 'Send code'}
        <ArrowRight />
      </button>
    </form>
  )
}
