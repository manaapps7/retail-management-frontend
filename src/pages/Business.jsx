import { useState } from 'react'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { ErrorNote, Field, PageHead, useToast } from '../ui.jsx'
import { BusinessForm } from './Onboarding.jsx'

function Password() {
  const toast = useToast()
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api.changePassword(pw)
      setPw('')
      toast('Password changed')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="stack" onSubmit={submit}>
      <ErrorNote message={error} />
      <Field label="New password" hint="At least 8 characters">
        <input type="password" required minLength={8} maxLength={72} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
      </Field>
      <div><button className="btn" disabled={busy}>Change password</button></div>
    </form>
  )
}

function DeleteAccount() {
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
    <div className="stack">
      <p className="muted">Permanently deletes your account, stock, customers, invoices and receipts. This cannot be undone.</p>
      <Field label="Type DELETE to confirm"><input value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <div><button className="btn danger" disabled={text !== 'DELETE' || busy} onClick={remove}>Delete my account</button></div>
    </div>
  )
}

export default function Business() {
  const { me, reloadMe } = useAuth()
  const toast = useToast()
  return (
    <>
      <PageHead title="Business" sub="Details shown on every invoice." />
      <div className="settings">
        <div className="card pad">
          <div className="section-title">Business details</div>
          <BusinessForm
            initial={me.business}
            submitLabel="Save changes"
            onSubmit={async (b) => { await api.updateBusiness(b); await reloadMe(); toast('Business saved') }}
          />
        </div>
        <div className="col">
          <div className="card pad">
            <div className="section-title">Password</div>
            <Password />
          </div>
          <div className="card pad danger-zone">
            <div className="section-title" style={{ color: 'var(--red)' }}>Delete account</div>
            <DeleteAccount />
          </div>
        </div>
      </div>
    </>
  )
}
