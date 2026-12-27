import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { Field, Icon, useFormValidation } from '../ui.jsx'

function isAlreadyExistsError(err) {
  if (err?.status === 409) return true
  return /already\s*(registered|exists|in use|taken)|duplicate/i.test(String(err?.message || ''))
}

function getRecoveryToken() {
  const hash = window.location.hash.replace(/^#/, '')
  if (!hash) return ''
  const params = new URLSearchParams(hash)
  return params.get('type') === 'recovery' ? (params.get('access_token') || '') : ''
}

function initialModeFromPath(pathname) {
  if (pathname === '/signup') return 'signup'
  if (pathname === '/forgot-password') return 'forgot'
  if (pathname === '/reset-password' && getRecoveryToken()) return 'reset'
  if (getRecoveryToken()) return 'reset'
  return 'login'
}

/** Clean modern SaaS illustration matching the ManaBill UI (invoice, analytics & stock cards). */
function BillingIllustration() {
  return (
    <svg
      className="auth-illus"
      viewBox="0 0 560 400"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="ManaBill billing, analytics, and inventory preview"
    >
      <defs>
        <filter id="abShadow" x="-15%" y="-15%" width="130%" height="145%">
          <feDropShadow dx="0" dy="18" stdDeviation="20" floodColor="#075985" floodOpacity="0.22" />
        </filter>
        <filter id="abShadowSm" x="-20%" y="-20%" width="140%" height="160%">
          <feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="#075985" floodOpacity="0.18" />
        </filter>
        <linearGradient id="abBlue" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0284c7" />
          <stop offset="100%" stopColor="#0369a1" />
        </linearGradient>
        <linearGradient id="abOrange" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fb923c" />
          <stop offset="100%" stopColor="#ea580c" />
        </linearGradient>
        <linearGradient id="abArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0284c7" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#0284c7" stopOpacity="0.01" />
        </linearGradient>
      </defs>

      {/* Subtle dotted grid backdrop */}
      <g fill="#ffffff" fillOpacity="0.28">
        {[40, 80, 120, 160, 200, 240, 280, 320, 360, 400, 440, 480, 520].map((x) =>
          [32, 72, 112, 152, 192, 232, 272, 312, 352].map((y) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" />
          )),
        )}
      </g>

      {/* Soft translucent rings */}
      <circle cx="280" cy="200" r="172" stroke="#ffffff" strokeOpacity="0.18" strokeWidth="1.5" strokeDasharray="6 8" />
      <circle cx="280" cy="200" r="126" fill="#ffffff" fillOpacity="0.08" />

      {/* Main Dashboard / Invoice Preview Card */}
      <g filter="url(#abShadow)">
        <rect x="86" y="46" width="356" height="278" rx="22" fill="#ffffff" />
        {/* Window top bar */}
        <rect x="86" y="46" width="356" height="44" rx="22" fill="#f8fafc" />
        <rect x="86" y="70" width="356" height="20" fill="#f8fafc" />
        <line x1="86" y1="90" x2="442" y2="90" stroke="#e2e8f0" strokeWidth="1" />
        <circle cx="110" cy="68" r="4.5" fill="#cbd5e1" />
        <circle cx="126" cy="68" r="4.5" fill="#cbd5e1" />
        <circle cx="142" cy="68" r="4.5" fill="#cbd5e1" />
        <rect x="166" y="61" width="108" height="14" rx="7" fill="#e0f2fe" />
        <rect x="178" y="65" width="60" height="6" rx="3" fill="#0284c7" fillOpacity="0.5" />
        {/* Status pill */}
        <rect x="368" y="57" width="54" height="22" rx="11" fill="#ecfdf5" />
        <circle cx="381" cy="68" r="3" fill="#10b981" />
        <rect x="389" y="65" width="24" height="6" rx="3" fill="#047857" fillOpacity="0.7" />

        {/* Mini KPI row */}
        <rect x="108" y="108" width="96" height="58" rx="12" fill="#f0f9ff" stroke="#bae6fd" strokeWidth="1" />
        <rect x="120" y="120" width="42" height="6" rx="3" fill="#0284c7" fillOpacity="0.45" />
        <rect x="120" y="135" width="64" height="12" rx="4" fill="#0f172a" fillOpacity="0.88" />
        <rect x="120" y="152" width="34" height="5" rx="2.5" fill="#0284c7" fillOpacity="0.55" />

        <rect x="216" y="108" width="96" height="58" rx="12" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="1" />
        <rect x="228" y="120" width="46" height="6" rx="3" fill="#94a3b8" />
        <rect x="228" y="135" width="58" height="12" rx="4" fill="#0f172a" fillOpacity="0.8" />
        <rect x="228" y="152" width="40" height="5" rx="2.5" fill="#10b981" fillOpacity="0.7" />

        <rect x="324" y="108" width="96" height="58" rx="12" fill="#fff7ed" stroke="#fed7aa" strokeWidth="1" />
        <rect x="336" y="120" width="38" height="6" rx="3" fill="#ea580c" fillOpacity="0.5" />
        <rect x="336" y="135" width="52" height="12" rx="4" fill="#0f172a" fillOpacity="0.82" />
        <rect x="336" y="152" width="42" height="5" rx="2.5" fill="#f97316" fillOpacity="0.75" />

        {/* Revenue Chart Card */}
        <rect x="108" y="182" width="312" height="120" rx="14" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="1" />
        <rect x="124" y="196" width="84" height="8" rx="4" fill="#0f172a" fillOpacity="0.75" />
        <rect x="352" y="196" width="52" height="14" rx="7" fill="#e0f2fe" />
        <rect x="362" y="201" width="32" height="4" rx="2" fill="#0284c7" fillOpacity="0.65" />

        {/* Subtle horizontal chart lines */}
        <line x1="124" y1="226" x2="404" y2="226" stroke="#e2e8f0" strokeWidth="1" strokeDasharray="3 4" />
        <line x1="124" y1="252" x2="404" y2="252" stroke="#e2e8f0" strokeWidth="1" strokeDasharray="3 4" />
        <line x1="124" y1="278" x2="404" y2="278" stroke="#e2e8f0" strokeWidth="1" />

        {/* Smooth area + line curve */}
        <path
          d="M124 274 L164 258 L204 264 L244 238 L284 246 L324 220 L364 230 L404 206 L404 278 L124 278 Z"
          fill="url(#abArea)"
        />
        <path
          d="M124 274 L164 258 L204 264 L244 238 L284 246 L324 220 L364 230 L404 206"
          stroke="url(#abBlue)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="244" cy="238" r="4" fill="#ffffff" stroke="#0284c7" strokeWidth="2.5" />
        <circle cx="324" cy="220" r="4" fill="#ffffff" stroke="#0284c7" strokeWidth="2.5" />
        <circle cx="404" cy="206" r="5" fill="#f97316" stroke="#ffffff" strokeWidth="2.5" />
      </g>

      {/* Floating Invoice Receipt Card (bottom-left) */}
      <g className="auth-float-a" filter="url(#abShadowSm)">
        <rect x="26" y="218" width="154" height="136" rx="16" fill="#ffffff" />
        <rect x="26" y="218" width="154" height="32" rx="16" fill="url(#abBlue)" />
        <rect x="26" y="236" width="154" height="14" fill="url(#abBlue)" />
        <rect x="42" y="230" width="58" height="7" rx="3.5" fill="#ffffff" fillOpacity="0.92" />
        <rect x="132" y="230" width="32" height="7" rx="3.5" fill="#bae6fd" />

        <rect x="42" y="264" width="76" height="6" rx="3" fill="#cbd5e1" />
        <rect x="134" y="264" width="30" height="6" rx="3" fill="#0f172a" fillOpacity="0.7" />
        <rect x="42" y="280" width="60" height="6" rx="3" fill="#cbd5e1" />
        <rect x="138" y="280" width="26" height="6" rx="3" fill="#0f172a" fillOpacity="0.7" />
        <rect x="42" y="296" width="70" height="6" rx="3" fill="#cbd5e1" />
        <rect x="130" y="296" width="34" height="6" rx="3" fill="#0f172a" fillOpacity="0.7" />

        <line x1="42" y1="316" x2="164" y2="316" stroke="#e2e8f0" strokeWidth="1" strokeDasharray="3 3" />
        <rect x="42" y="327" width="42" height="8" rx="4" fill="#64748b" />
        <rect x="116" y="325" width="48" height="12" rx="6" fill="#0284c7" fillOpacity="0.14" />
        <rect x="124" y="328" width="32" height="6" rx="3" fill="#0284c7" />
      </g>

      {/* Floating Paid Badge Card (top-right) */}
      <g className="auth-float-b" filter="url(#abShadowSm)">
        <rect x="364" y="18" width="166" height="64" rx="16" fill="#ffffff" />
        <circle cx="396" cy="50" r="18" fill="#ecfdf5" />
        <path d="M388 50 l5.5 5.5 l10.5 -11" stroke="#10b981" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="424" y="38" width="76" height="8" rx="4" fill="#0f172a" fillOpacity="0.82" />
        <rect x="424" y="53" width="54" height="7" rx="3.5" fill="#10b981" fillOpacity="0.65" />
      </g>

      {/* Floating Stock Alert Pill (bottom-right) */}
      <g className="auth-float-b" filter="url(#abShadowSm)" style={{ animationDelay: '-1.6s' }}>
        <rect x="368" y="294" width="164" height="62" rx="16" fill="#ffffff" />
        <rect x="382" y="309" width="32" height="32" rx="10" fill="url(#abOrange)" />
        <path d="M398 318 l8 4 v8 l-8 4 l-8 -4 v-8 Z" stroke="#ffffff" strokeWidth="1.8" strokeLinejoin="round" fill="none" />
        <path d="M390 322 l8 4 l8 -4" stroke="#ffffff" strokeWidth="1.8" strokeLinejoin="round" fill="none" />
        <rect x="424" y="314" width="78" height="8" rx="4" fill="#0f172a" fillOpacity="0.82" />
        <rect x="424" y="329" width="90" height="7" rx="3.5" fill="#fed7aa" />
        <rect x="424" y="329" width="58" height="7" rx="3.5" fill="#f97316" />
      </g>
    </svg>
  )
}

export default function AuthPage() {
  const { login } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const justConfirmed = new URLSearchParams(location.search).has('code') && !getRecoveryToken()
  const [recoveryToken, setRecoveryToken] = useState(() => getRecoveryToken())
  const [mode, setMode] = useState(() => initialModeFromPath(location.pathname))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState(justConfirmed ? 'Email confirmed. You can log in now.' : '')
  const [accountExists, setAccountExists] = useState(false)
  const [needsConfirm, setNeedsConfirm] = useState(false)
  const [showMismatch, setShowMismatch] = useState(false)
  const { errors, setErrors, validate, clear } = useFormValidation()

  useEffect(() => {
    const token = getRecoveryToken()
    if (token) {
      setRecoveryToken(token)
      setMode('reset')
      setError('')
      setInfo('')
    } else if (location.pathname === '/signup') {
      setMode('signup')
    } else if (location.pathname === '/forgot-password') {
      setMode('forgot')
    } else if (location.pathname === '/login' && mode !== 'reset') {
      setMode('login')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname])

  const switchMode = (m, { keepEmail = true, keepInfo = false } = {}) => {
    setMode(m)
    setError('')
    if (!keepInfo) setInfo('')
    setAccountExists(false)
    setNeedsConfirm(false)
    setShowMismatch(false)
    setErrors({})
    setPassword('')
    setConfirmPassword('')
    if (!keepEmail) setEmail('')
    const target = m === 'signup' ? '/signup' : m === 'forgot' ? '/forgot-password' : m === 'reset' ? '/reset-password' : '/login'
    navigate(target, { replace: true })
  }

  const passwordsMatch = password.length > 0 && confirmPassword.length > 0 && password === confirmPassword

  async function submit(e) {
    e.preventDefault()
    setError('')
    setInfo('')
    setAccountExists(false)
    setShowMismatch(false)

    if (!validate(e.currentTarget)) return

    if (mode === 'signup' || mode === 'reset') {
      if (password !== confirmPassword) {
        setShowMismatch(true)
        setError('Passwords do not match. Please enter the same password twice.')
        return
      }
    }

    setBusy(true)
    try {
      if (mode === 'login') {
        await login(email.trim(), password)
      } else if (mode === 'signup') {
        const res = await api.signup(email.trim(), password)
        const emptyIdentities =
          res?.already_exists === true ||
          (Array.isArray(res?.identities) && res.identities.length === 0) ||
          (Array.isArray(res?.user?.identities) && res.user.identities.length === 0)
        if (emptyIdentities) {
          setAccountExists(true)
          setPassword('')
          setConfirmPassword('')
          return
        }
        setMode('login')
        setPassword('')
        setConfirmPassword('')
        setNeedsConfirm(true)
        setInfo('Account created. Click the confirmation link we emailed you, then log in.')
        navigate('/login', { replace: true })
      } else if (mode === 'forgot') {
        await api.forgotPassword(email.trim())
        setInfo('If an account exists for that email, we sent a password reset link. Check your inbox.')
      } else if (mode === 'reset') {
        if (!recoveryToken) {
          setError('Reset link is missing or expired. Please request a new password reset link.')
          return
        }
        await api.resetPasswordWithToken(recoveryToken, password)
        setRecoveryToken('')
        window.history.replaceState(null, '', '/login')
        setMode('login')
        setPassword('')
        setConfirmPassword('')
        setInfo('Password updated successfully. You can log in now.')
      }
    } catch (err) {
      if (mode === 'signup' && isAlreadyExistsError(err)) {
        setAccountExists(true)
        setPassword('')
        setConfirmPassword('')
      } else if (mode === 'forgot' && (err.status === 404 || err.status === 405)) {
        setError('Forgot password endpoint (/auth/forgot-password) is not enabled on the backend yet.')
      } else {
        setError(err.message)
        if (err.status === 403) setNeedsConfirm(true)
      }
    } finally {
      setBusy(false)
    }
  }

  async function resend() {
    setError('')
    try {
      await api.resend(email.trim())
      setInfo('Confirmation email sent again. Check your inbox.')
    } catch (err) {
      setError(err.message)
    }
  }

  const heading = mode === 'login'
    ? 'Welcome back'
    : mode === 'signup'
      ? 'Create your account'
      : mode === 'forgot'
        ? 'Forgot password?'
        : 'Set new password'

  const subtext = mode === 'login'
    ? 'Please enter your details to sign in'
    : mode === 'signup'
      ? 'Start billing your customers in minutes'
      : mode === 'forgot'
        ? 'Enter your email and we’ll send you a reset link'
        : 'Choose a new password for your account'

  return (
    <div className="auth-page">
      <div className="auth-left">
        <div className="auth-brand">
          <img src="/logo.png" alt="ManaBill" className="auth-brand-logo" />
          <div className="auth-brand-text">
            <span>ManaBill</span>
            <small>by ManaApps</small>
          </div>
        </div>

        <div className="auth-box">
          <h1>{heading}</h1>
          <p className="auth-sub">{subtext}</p>

          {info && <div className="note ok"><Icon name="checkCircle" size={16} /><span>{info}</span></div>}
          {error && <div className="note err"><Icon name="alert" size={16} /><span>{error}</span></div>}

          {accountExists && (
            <div className="note warn auth-alert">
              <div className="auth-alert-row">
                <Icon name="alert" size={16} />
                <span>An account with <b>{email.trim()}</b> already exists.</span>
              </div>
              <div className="row" style={{ gap: 8 }}>
                <button type="button" className="btn xs primary" onClick={() => switchMode('login')}>Sign in instead</button>
                <button type="button" className="btn xs" onClick={() => switchMode('forgot')}>Forgot password?</button>
              </div>
            </div>
          )}

          <form className="stack auth-form" noValidate onSubmit={submit}>
            {mode !== 'reset' && (
              <Field label="Email address" error={errors.email}>
                <input
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); clear('email'); if (accountExists) setAccountExists(false) }}
                  placeholder="you@shop.com"
                />
              </Field>
            )}

            {mode !== 'forgot' && (
              <Field
                label={mode === 'reset' ? 'New password' : 'Password'}
                error={errors.password}
                hint={mode !== 'login' ? 'At least 8 characters' : undefined}
              >
                <input
                  name="password"
                  type="password"
                  required
                  minLength={mode === 'login' ? 1 : 8}
                  maxLength={72}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); clear('password'); if (showMismatch) setShowMismatch(false) }}
                  placeholder="••••••••"
                />
              </Field>
            )}

            {(mode === 'signup' || mode === 'reset') && (
              <Field
                label={mode === 'reset' ? 'Confirm new password' : 'Confirm password'}
                error={errors.confirmPassword || (showMismatch && !passwordsMatch ? 'Passwords do not match' : '')}
                hint={
                  passwordsMatch
                    ? <span style={{ color: 'var(--green)', fontWeight: 600 }}>Passwords match</span>
                    : 'Re-enter your password to confirm'
                }
              >
                <input
                  name="confirmPassword"
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => { setConfirmPassword(e.target.value); clear('confirmPassword'); if (showMismatch) setShowMismatch(false) }}
                  placeholder="••••••••"
                  style={passwordsMatch ? { borderColor: 'var(--green-dot)' } : undefined}
                />
              </Field>
            )}

            {mode === 'login' && (
              <div className="auth-row-opts">
                <span className="muted" style={{ fontSize: 12.5 }}>Smart billing for your shop</span>
                <button
                  type="button"
                  className="link"
                  style={{ fontSize: 13 }}
                  onClick={() => switchMode('forgot')}
                >
                  Forgot password
                </button>
              </div>
            )}

            <button className="btn primary auth-submit" disabled={busy}>
              {busy
                ? 'Please wait…'
                : mode === 'login'
                  ? 'Sign in'
                  : mode === 'signup'
                    ? 'Sign up'
                    : mode === 'forgot'
                      ? 'Send reset link'
                      : 'Update password'}
            </button>
          </form>

          {mode === 'login' && (
            <p className="auth-switch">
              Don&apos;t have an account?{' '}
              <button type="button" className="link" onClick={() => switchMode('signup')}>Sign up</button>
            </p>
          )}
          {mode === 'signup' && (
            <p className="auth-switch">
              Already have an account?{' '}
              <button type="button" className="link" onClick={() => switchMode('login')}>Sign in</button>
            </p>
          )}
          {(mode === 'forgot' || mode === 'reset') && (
            <p className="auth-switch">
              Remember your password?{' '}
              <button type="button" className="link" onClick={() => switchMode('login')}>Back to sign in</button>
            </p>
          )}

          {needsConfirm && email && mode === 'login' && (
            <p className="auth-switch" style={{ marginTop: 10 }}>
              Didn&apos;t get the email?{' '}
              <button type="button" className="link" onClick={resend}>Resend confirmation</button>
            </p>
          )}
        </div>

        <div />
      </div>

      <div className="auth-right" aria-hidden="true">
        <div className="auth-right-inner">
          <div className="auth-right-copy">
            <span className="auth-aside-badge">Simple Billing for Everyone</span>
            <h2>Smart Billing for Smart Business.</h2>
            <p>
              Simplify your shop with ManaBill. Create GST-compliant invoices, track stock automatically,
              manage customers, and download PDF receipts to print or share.
            </p>
          </div>
          <BillingIllustration />
        </div>
      </div>
    </div>
  )
}
