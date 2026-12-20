import { useState } from 'react'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { Field } from '../ui.jsx'

export default function AuthPage() {
  const { login } = useAuth()
  const justConfirmed = new URLSearchParams(window.location.search).has('code')
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState(justConfirmed ? 'Email confirmed. You can log in now.' : '')
  const [needsConfirm, setNeedsConfirm] = useState(false)

  const switchMode = (m) => { setMode(m); setError(''); setInfo(''); setNeedsConfirm(false) }

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setInfo('')
    try {
      if (mode === 'login') {
        await login(email, password)
      } else {
        await api.signup(email, password)
        setMode('login')
        setPassword('')
        setNeedsConfirm(true)
        setInfo('Account created. Click the confirmation link we emailed you, then log in.')
      }
    } catch (err) {
      setError(err.message)
      if (err.status === 403) setNeedsConfirm(true)
    } finally {
      setBusy(false)
    }
  }

  async function resend() {
    setError('')
    try {
      await api.resend(email)
      setInfo('Confirmation email sent again. Check your inbox.')
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="authwrap">
      <div className="card authcard">
        <div className="brand"><div className="logo">R</div><span>Retail Manager</span></div>
        <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
        <p className="sub">{mode === 'login' ? 'Log in to manage your shop.' : 'Start billing in minutes.'}</p>

        <div className="tabs" role="tablist">
          <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => switchMode('login')}>Log in</button>
          <button type="button" className={mode === 'signup' ? 'on' : ''} onClick={() => switchMode('signup')}>Sign up</button>
        </div>

        {info && <div className="note ok">{info}</div>}
        {error && <div className="note err">{error}</div>}

        <form className="stack" onSubmit={submit}>
          <Field label="Email">
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@shop.com" />
          </Field>
          <Field label="Password" hint={mode === 'signup' ? 'At least 8 characters' : undefined}>
            <input
              type="password" required minLength={mode === 'signup' ? 8 : 1} maxLength={72}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password} onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <button className="btn primary block" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
          </button>
        </form>

        {needsConfirm && email && (
          <p className="muted" style={{ marginTop: 14, textAlign: 'center' }}>
            Didn't get the email? <button type="button" className="link" style={{ padding: 0 }} onClick={resend}>Resend confirmation</button>
          </p>
        )}
      </div>
    </div>
  )
}
