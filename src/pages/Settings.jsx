import { useState } from 'react'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { useTheme } from '../theme.jsx'
import { Avatar, Badge, ErrorNote, Field, Icon, PageHead, useFormValidation, useToast } from '../ui.jsx'
import { BusinessForm } from './Onboarding.jsx'

const TEMPLATE_OPTIONS = [
  { id: 'modern', label: 'Modern A4', desc: 'Clean sky-blue header with status stamp & totals box.' },
  { id: 'receipt', label: '80mm Receipt', desc: 'Compact thermal printer format for quick counters.' },
]

function BusinessSection() {
  const { me, reloadMe } = useAuth()
  const toast = useToast()
  const b = me.business
  return (
    <div className="settings-panel">
      <div className="biz-preview">
        <div className="biz-preview-left">
          <Avatar name={b.name} size={48} />
          <div>
            <b>{b.name}</b>
            {b.slogan && <small style={{ color: 'var(--primary-dark)', fontStyle: 'italic', marginTop: 1 }}>{b.slogan}</small>}
            <small>
              {[b.owner_name ? `Prop: ${b.owner_name}` : null, b.phone, b.gstin ? `GSTIN: ${b.gstin}` : null].filter(Boolean).join(' · ') || 'Add phone, owner or GSTIN below'}
            </small>
          </div>
        </div>
        <div className="row">
          <Badge kind="blue">{b.currency}</Badge>
          <Badge kind="gray">Prefix: {b.invoice_prefix}</Badge>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <div>
            <h2>Change business details</h2>
            <p>These details appear on every invoice, PDF, and thermal receipt you generate.</p>
          </div>
        </div>
        <div className="card-body">
          <BusinessForm
            initial={b}
            submitLabel="Save business details"
            onSubmit={async (payload) => {
              await api.updateBusiness(payload)
              await reloadMe()
              toast('Business details updated')
            }}
          />
        </div>
      </div>
    </div>
  )
}

function InvoicePrefsSection() {
  const toast = useToast()
  const [tpl, setTpl] = useState(() => {
    try {
      return localStorage.getItem('rms_template') === 'receipt' ? 'receipt' : 'modern'
    } catch {
      return 'modern'
    }
  })

  const pick = (id) => {
    setTpl(id)
    try { localStorage.setItem('rms_template', id) } catch { /* ignore */ }
    toast('Default invoice template saved')
  }

  return (
    <div className="settings-panel">
      <div className="card">
        <div className="card-head">
          <div>
            <h2>Default invoice style</h2>
            <p>Choose which layout opens first when previewing or printing an invoice.</p>
          </div>
        </div>
        <div className="card-body">
          <div className="tpl-cards">
            {TEMPLATE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={'tpl-card' + (tpl === opt.id ? ' on' : '')}
                onClick={() => pick(opt.id)}
              >
                <div className={'tpl-mock' + (opt.id === 'receipt' ? ' receipt' : '')}>
                  <div className={'bar ' + (opt.id === 'modern' ? 'accent' : 'dark')} />
                  <div className="bar" style={{ width: '90%' }} />
                  <div className="bar" style={{ width: '75%' }} />
                  <div className="bar" style={{ width: '50%', marginTop: 'auto' }} />
                </div>
                <div className="row" style={{ gap: 6, width: '100%' }}>
                  <b>{opt.label}</b>
                  {tpl === opt.id && <span className="tpl-check"><Icon name="checkCircle" size={16} /></span>}
                </div>
                <small>{opt.desc}</small>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function SecuritySection() {
  const toast = useToast()
  const [pw, setPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { errors, validate, clear } = useFormValidation()

  async function submit(e) {
    e.preventDefault()
    if (!validate(e.currentTarget)) return
    if (pw !== confirmPw) return setError('Passwords do not match.')
    setBusy(true)
    setError('')
    try {
      await api.changePassword(pw)
      setPw('')
      setConfirmPw('')
      toast('Password updated successfully')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="settings-panel">
      <div className="card">
        <div className="card-head">
          <div>
            <h2>Change password</h2>
            <p>Use a strong password with at least 8 characters to keep your account secure.</p>
          </div>
        </div>
        <div className="card-body">
          <form className="stack" noValidate onSubmit={submit}>
            <ErrorNote message={error} />
            <div className="grid2">
              <Field label="New password" error={errors.pw} hint="Minimum 8 characters">
                <input
                  name="pw"
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                  value={pw}
                  onChange={(e) => { setPw(e.target.value); clear('pw') }}
                  placeholder="Enter new password"
                />
              </Field>
              <Field label="Confirm new password" error={errors.confirmPw}>
                <input
                  name="confirmPw"
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                  value={confirmPw}
                  onChange={(e) => { setConfirmPw(e.target.value); clear('confirmPw') }}
                  placeholder="Re-enter new password"
                />
              </Field>
            </div>
            <div className="actions" style={{ justifyContent: 'flex-start' }}>
              <button className="btn primary" disabled={busy}>
                <Icon name="lock" size={15} />
                {busy ? 'Updating…' : 'Update password'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

function AccountSection() {
  const { logout } = useAuth()
  const toast = useToast()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)

  async function remove() {
    setBusy(true)
    try {
      await api.deleteMe()
      toast('Account deleted')
      logout()
    } catch (e) {
      toast(e.message, 'err')
      setBusy(false)
    }
  }

  return (
    <div className="settings-panel">
      <div className="card danger-zone">
        <div className="card-head">
          <div>
            <h2 style={{ color: 'var(--red)' }}>Danger zone</h2>
            <p>Permanently delete your account, business, stock, customers, invoices, and receipts.</p>
          </div>
        </div>
        <div className="card-body">
          <div className="stack">
            <div className="note err" style={{ marginBottom: 0 }}>
              <Icon name="alert" size={16} />
              <span>This action is permanent and cannot be undone.</span>
            </div>
            <div className="row" style={{ alignItems: 'flex-end', gap: 12 }}>
              <Field label="Type DELETE to confirm" className="grow-field">
                <input value={text} onChange={(e) => setText(e.target.value)} placeholder="DELETE" />
              </Field>
              <button
                type="button"
                className="btn danger-solid"
                disabled={text !== 'DELETE' || busy}
                onClick={remove}
              >
                <Icon name="trash" size={15} />
                {busy ? 'Deleting…' : 'Delete my account'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function AppearanceSection() {
  const { theme, setTheme } = useTheme()
  const toast = useToast()

  const pick = (next) => {
    if (next === theme) return
    setTheme(next)
    toast(next === 'dark' ? 'Dark mode enabled' : 'Light mode enabled')
  }

  return (
    <div className="settings-panel">
      <div className="card">
        <div className="card-head">
          <div>
            <h2>Appearance</h2>
            <p>Switch between light and dark mode for your workspace. Printed invoices always stay crisp white.</p>
          </div>
        </div>
        <div className="card-body">
          <div className="tpl-cards">
            {[
              { id: 'light', label: 'Light mode', desc: 'Clean sky-blue daylight workspace.' },
              { id: 'dark', label: 'Dark mode', desc: 'Low-glare navy slate theme for night billing.' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={'tpl-card' + (theme === opt.id ? ' on' : '')}
                onClick={() => pick(opt.id)}
              >
                <div className={'theme-mock ' + opt.id}>
                  <div className="tm-side" />
                  <div className="tm-main">
                    <div className="tm-bar accent" />
                    <div className="tm-bar" />
                    <div className="tm-grid">
                      <span />
                      <span />
                    </div>
                  </div>
                </div>
                <div className="row" style={{ gap: 6, width: '100%' }}>
                  <Icon name={opt.id === 'dark' ? 'moon' : 'sun'} size={15} />
                  <b>{opt.label}</b>
                  {theme === opt.id && <span className="tpl-check"><Icon name="checkCircle" size={16} /></span>}
                </div>
                <small>{opt.desc}</small>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Settings() {
  return (
    <>
      <PageHead title="Settings" sub="Manage your business profile, appearance, invoice layout, security, and account." />

      <div className="settings-stack">
        <BusinessSection />
        <AppearanceSection />
        <InvoicePrefsSection />
        <SecuritySection />
        <AccountSection />
      </div>
    </>
  )
}
