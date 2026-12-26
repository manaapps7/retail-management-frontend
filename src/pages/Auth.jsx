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
        // Supabase returns 200 with empty identities[] when email already exists and confirm-email is enabled.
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
    ? <>Welcome <span className="text-gradient">back</span></>
    : mode === 'signup'
      ? <>Create your <span className="text-gradient">account</span></>
      : mode === 'forgot'
        ? <>Forgot <span className="text-gradient">password?</span></>
        : <>Set new <span className="text-gradient">password</span></>

  const subtext = mode === 'login'
    ? 'Sign in to open your ManaBill workspace.'
    : mode === 'signup'
      ? 'Start billing your customers in minutes.'
      : mode === 'forgot'
        ? 'Enter your email and we’ll send you a reset link.'
        : 'Choose a new password for your account.'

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
          <h1>{heading}</h1>
          <p className="sub">{subtext}</p>

          {(mode === 'login' || mode === 'signup') && (
            <div className="tabs" role="tablist">
              <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => switchMode('login')}>Log in</button>
              <button type="button" className={mode === 'signup' ? 'on' : ''} onClick={() => switchMode('signup')}>Sign up</button>
            </div>
          )}

          {info && <div className="note ok"><Icon name="checkCircle" size={16} /><span>{info}</span></div>}
          {error && <div className="note err"><Icon name="alert" size={16} /><span>{error}</span></div>}

          {accountExists && (
            <div className="note warn auth-alert">
              <div className="auth-alert-row">
                <Icon name="alert" size={16} />
                <span>An account with <b>{email.trim()}</b> already exists.</span>
              </div>
              <div className="row" style={{ gap: 8 }}>
                <button type="button" className="btn xs primary" onClick={() => switchMode('login')}>Log in instead</button>
                <button type="button" className="btn xs" onClick={() => switchMode('forgot')}>Forgot password?</button>
              </div>
            </div>
          )}

          <form className="stack" noValidate onSubmit={submit}>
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
              <div className={'field' + (errors.password ? ' has-error' : '')}>
                <div className="row-between" style={{ gap: 8 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 700, color: errors.password ? 'var(--red)' : 'var(--text)', fontFamily: 'Outfit, sans-serif' }}>
                    {mode === 'reset' ? 'New password' : 'Password'}
                  </span>
                  {mode === 'login' && (
                    <button
                      type="button"
                      className="link"
                      style={{ fontSize: 12.5 }}
                      onClick={() => switchMode('forgot')}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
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
                {errors.password ? (
                  <span className="field-err" role="alert"><Icon name="alert" size={13} /><span>{errors.password}</span></span>
                ) : (
                  mode !== 'login' && <small>At least 8 characters</small>
                )}
              </div>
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

            <button
              className="btn primary block"
              disabled={busy}
            >
              {busy
                ? 'Please wait…'
                : mode === 'login'
                  ? 'Log in'
                  : mode === 'signup'
                    ? 'Create account'
                    : mode === 'forgot'
                      ? 'Send reset link'
                      : 'Update password'}
            </button>
          </form>

          {(mode === 'forgot' || mode === 'reset') && (
            <p className="muted" style={{ marginTop: 18, textAlign: 'center', fontSize: 13 }}>
              Remember your password?{' '}
              <button type="button" className="link" onClick={() => switchMode('login')}>Back to log in</button>
            </p>
          )}

          {needsConfirm && email && mode === 'login' && (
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
