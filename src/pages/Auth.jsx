import { useState } from 'react'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { Field, Icon } from '../ui.jsx'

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
      <div className="auth-split">
        <div className="auth-aside">
          <div className="brand">
            <div className="auth-logo-chip">
              <img src="/manabill.png" alt="ManaApps" />
            </div>
          </div>

          <div style={{ position: 'relative', zIndex: 1 }}>
            <span className="auth-aside-badge">Simple Billing for Everyone</span>
            <h2>Smart Billing for Smart Business.</h2>
            <p>Simplify your shop with ManaBill. Create GST-compliant invoices, track stock automatically, manage customers, and download PDF receipts to print or share.</p>
          </div>

          <div className="auth-perks">
            <div className="auth-perk">
              <div className="auth-perk-ico"><Icon name="invoices" size={16} /></div>
              <span>Modern A4, Classic GST & 80mm thermal receipts</span>
            </div>
            <div className="auth-perk">
              <div className="auth-perk-ico"><Icon name="stock" size={16} /></div>
              <span>Automatic inventory deductions & low-stock alerts</span>
            </div>
            <div className="auth-perk">
              <div className="auth-perk-ico"><Icon name="customers" size={16} /></div>
              <span>Customer profiles with complete purchase history</span>
            </div>
          </div>
        </div>

        <div className="auth-form-pane">
          <h1>
            {mode === 'login' ? <>Welcome <span className="text-gradient">back</span></> : <>Create your <span className="text-gradient">account</span></>}
          </h1>
          <p className="sub">{mode === 'login' ? 'Sign in to open your ManaBill workspace.' : 'Start billing your customers in minutes.'}</p>

          <div className="tabs" role="tablist">
            <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => switchMode('login')}>Log in</button>
            <button type="button" className={mode === 'signup' ? 'on' : ''} onClick={() => switchMode('signup')}>Sign up</button>
          </div>

          {info && <div className="note ok"><Icon name="checkCircle" size={16} /><span>{info}</span></div>}
          {error && <div className="note err"><Icon name="alert" size={16} /><span>{error}</span></div>}

          <form className="stack" onSubmit={submit}>
            <Field label="Email address">
              <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@shop.com" />
            </Field>
            <Field label="Password" hint={mode === 'signup' ? 'At least 8 characters' : undefined}>
              <input
                type="password" required minLength={mode === 'signup' ? 8 : 1} maxLength={72}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password} onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </Field>
            <button className="btn primary block" disabled={busy}>
              {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
            </button>
          </form>

          {needsConfirm && email && (
            <p className="muted" style={{ marginTop: 16, textAlign: 'center', fontSize: 13 }}>
              Didn't get the email?{' '}
              <button type="button" className="link" onClick={resend}>Resend confirmation</button>
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
