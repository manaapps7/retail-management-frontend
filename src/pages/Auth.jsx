import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { useTheme } from '../theme.jsx'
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

function getHashError() {
  const hash = window.location.hash.replace(/^#/, '')
  const search = window.location.search.replace(/^\?/, '')
  const params = new URLSearchParams(hash || search)
  const desc = params.get('error_description')
  return desc ? desc.replace(/\+/g, ' ') : ''
}

function parseWaitSeconds(msg) {
  const m = String(msg || '').match(/wait\s+(\d+)\s+second/i)
  return m ? Math.max(1, Number(m[1])) : 0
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
  const { theme, toggleTheme } = useTheme()
  const location = useLocation()
  const navigate = useNavigate()

  const justConfirmed = new URLSearchParams(location.search).has('code') && !getRecoveryToken()
  const [recoveryToken, setRecoveryToken] = useState(() => getRecoveryToken())
  const [mode, setMode] = useState(() => initialModeFromPath(location.pathname))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [resending, setResending] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [forgotCooldown, setForgotCooldown] = useState(0)
  const [error, setError] = useState(() => getHashError())
  const [info, setInfo] = useState(justConfirmed && !getHashError() ? 'Email confirmed. You can log in now.' : '')
  const [accountExists, setAccountExists] = useState(false)
  const [needsConfirm, setNeedsConfirm] = useState(false)
  const [showMismatch, setShowMismatch] = useState(false)
  const { errors, setErrors, validate, clear } = useFormValidation()

  useEffect(() => {
    if (resendCooldown <= 0) return
    const id = setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000)
    return () => clearTimeout(id)
  }, [resendCooldown])

  useEffect(() => {
    if (forgotCooldown <= 0) return
    const id = setTimeout(() => setForgotCooldown((c) => Math.max(0, c - 1)), 1000)
    return () => clearTimeout(id)
  }, [forgotCooldown])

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
        setResendCooldown(60)
        setInfo('Account created. Click the confirmation link we emailed you, then log in. Check spam if you don’t see it.')
        navigate('/login', { replace: true })
      } else if (mode === 'forgot') {
        if (forgotCooldown > 0) return
        await api.forgotPassword(email.trim())
        setForgotCooldown(60)
        setInfo('If an account exists for that email, we sent a password reset link. Check your inbox and spam folder.')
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
        if (err.status === 429 && mode === 'forgot') {
          const secs = parseWaitSeconds(err.message)
          if (secs > 0) setForgotCooldown(secs)
        }
        if (err.status === 403) setNeedsConfirm(true)
      }
    } finally {
      setBusy(false)
    }
  }

  async function resend() {
    const trimmed = email.trim()
    if (!trimmed) {
      setError('Enter your email address first.')
      return
    }
    if (resending || resendCooldown > 0) return
    setError('')
    setInfo('')
    setResending(true)
    try {
      await api.resend(trimmed)
      setResendCooldown(60)
      setInfo('Confirmation email sent again. Check your inbox and spam folder.')
    } catch (err) {
      if (err.status === 429) {
        const secs = parseWaitSeconds(err.message)
        if (secs > 0) setResendCooldown(secs)
      }
      setError(err.message)
    } finally {
      setResending(false)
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
      <button
        type="button"
        className="auth-theme-btn"
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
      >
        <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={15} />
        <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
      </button>

      <div className="auth-right" aria-hidden="true">
        <img
          src={theme === 'dark' ? '/loginsingup-dark.svg' : '/loginsingup.svg?v=3'}
          alt="Create bills, track stock, and send invoices on WhatsApp in one tap"
          className="auth-right-svg"
        />
      </div>

      <div className="auth-left">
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
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn xs primary" onClick={() => switchMode('login')}>Sign in instead</button>
                <button type="button" className="btn xs" onClick={() => switchMode('forgot')}>Forgot password?</button>
                <button type="button" className="btn xs" disabled={resending || resendCooldown > 0} onClick={resend}>
                  {resending ? 'Sending…' : resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend confirmation'}
                </button>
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

            <button className="btn primary auth-submit" disabled={busy || (mode === 'forgot' && forgotCooldown > 0)}>
              {busy
                ? 'Please wait…'
                : mode === 'login'
                  ? 'Sign in'
                  : mode === 'signup'
                    ? 'Sign up'
                    : mode === 'forgot'
                      ? forgotCooldown > 0
                        ? `Wait ${forgotCooldown}s to resend`
                        : 'Send reset link'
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
              <button
                type="button"
                className="link"
                disabled={resending || resendCooldown > 0}
                onClick={resend}
              >
                {resending ? 'Sending…' : resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend confirmation'}
              </button>
            </p>
          )}
        </div>

        <div />
      </div>
    </div>
  )
}
