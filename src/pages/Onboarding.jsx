import { useState } from 'react'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { clean } from '../util.js'
import { ErrorNote, Field, Icon } from '../ui.jsx'

export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED']

export function BusinessForm({ initial, submitLabel, onSubmit }) {
  const [f, setF] = useState({
    name: '', owner_name: '', phone: '', email: '', address: '', gstin: '', currency: 'INR', invoice_prefix: 'INV',
    ...Object.fromEntries(
      ['name', 'owner_name', 'phone', 'email', 'address', 'gstin', 'currency', 'invoice_prefix']
        .filter((k) => initial && k in initial)
        .map((k) => [k, initial[k] ?? '']),
    ),
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onSubmit(clean({ ...f, invoice_prefix: f.invoice_prefix.toUpperCase() }))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="stack" onSubmit={submit}>
      <ErrorNote message={error} />
      <Field label="Business name *">
        <input required value={f.name} onChange={set('name')} placeholder="Sharma Traders" />
      </Field>
      <div className="grid2">
        <Field label="Owner name"><input value={f.owner_name} onChange={set('owner_name')} placeholder="Optional" /></Field>
        <Field label="Phone"><input value={f.phone} onChange={set('phone')} placeholder="+91 98765 43210" /></Field>
      </div>
      <div className="grid2">
        <Field label="Business email"><input type="email" value={f.email} onChange={set('email')} placeholder="billing@shop.com" /></Field>
        <Field label="GSTIN"><input value={f.gstin} maxLength={20} onChange={set('gstin')} placeholder="Optional" /></Field>
      </div>
      <Field label="Address"><textarea value={f.address} onChange={set('address')} placeholder="Shop address shown on invoices" /></Field>
      <div className="grid2">
        <Field label="Currency">
          <select value={f.currency} onChange={set('currency')}>
            {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Invoice prefix" hint="Invoices are numbered like INV-00001">
          <input required maxLength={10} value={f.invoice_prefix} onChange={set('invoice_prefix')} />
        </Field>
      </div>
      <div className="actions">
        <button className="btn primary" disabled={busy}>
          <Icon name="check" size={15} />
          {busy ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  )
}

export default function Onboarding() {
  const { me, reloadMe, logout } = useAuth()
  return (
    <div className="authwrap">
      <div className="card authcard">
        <div className="brand">
          <img src="/logo.png" alt="ManaApps" className="brand-logo-img" />
          <span>ManaBill</span>
        </div>
        <h1>Set up your <span className="text-gradient">business</span></h1>
        <p className="sub">Signed in as <b>{me?.email}</b>. These details appear on your invoices.</p>
        <BusinessForm
          submitLabel="Save and continue"
          onSubmit={async (b) => { await api.createBusiness(b); await reloadMe() }}
        />
        <p className="muted" style={{ marginTop: 18, textAlign: 'center', fontSize: 13 }}>
          <button type="button" className="link" onClick={logout}>Log out</button>
        </p>
      </div>
    </div>
  )
}
