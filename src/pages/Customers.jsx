import { useState } from 'react'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { clean, dateTime, money, useDebounced, useLoad } from '../util.js'
import { Badge, Empty, ErrorNote, Field, Modal, PageHead, Spinner, statusKind, useToast } from '../ui.jsx'

function CustomerForm({ customer, onDone }) {
  const toast = useToast()
  const [f, setF] = useState({ name: customer?.name ?? '', phone: customer?.phone ?? '', email: customer?.email ?? '', address: customer?.address ?? '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const body = clean(f)
      if (customer) await api.updateCustomer(customer.id, body)
      else await api.createCustomer(body)
      toast(customer ? 'Customer updated' : 'Customer added')
      onDone()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="stack" onSubmit={submit}>
      <ErrorNote message={error} />
      <Field label="Name *"><input required value={f.name} onChange={set('name')} autoFocus /></Field>
      <Field label="Phone *" hint="Customers are matched by phone number. Include the country code if not +91."><input required value={f.phone} onChange={set('phone')} placeholder="98765 43210" /></Field>
      <Field label="Email"><input type="email" value={f.email} onChange={set('email')} /></Field>
      <Field label="Address"><textarea value={f.address} onChange={set('address')} /></Field>
      <div className="actions"><button className="btn primary" disabled={busy}>{busy ? 'Saving…' : customer ? 'Save changes' : 'Add customer'}</button></div>
    </form>
  )
}

function History({ customer, cur }) {
  const { data, loading, error } = useLoad(() => api.customerInvoices(customer.id), [customer.id])
  return (
    <>
      <dl className="kv" style={{ marginBottom: 16 }}>
        <dt>Phone</dt><dd>{customer.phone}</dd>
        {customer.email && <><dt>Email</dt><dd>{customer.email}</dd></>}
        {customer.address && <><dt>Address</dt><dd>{customer.address}</dd></>}
      </dl>
      <div className="section-title">Invoices</div>
      <ErrorNote message={error} />
      {loading ? <Spinner /> : !data?.length ? <p className="muted">No invoices yet.</p> : (
        <div className="tablewrap card">
          <table>
            <tbody>
              {data.map((i) => (
                <tr key={i.id}>
                  <td className="strong">{i.invoice_number}</td>
                  <td className="muted">{dateTime(i.created_at)}</td>
                  <td><Badge kind={statusKind[i.status]}>{i.status}</Badge></td>
                  <td className="r mono">{money(i.total, cur)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

export default function Customers() {
  const { me } = useAuth()
  const toast = useToast()
  const cur = me.business.currency
  const [q, setQ] = useState('')
  const dq = useDebounced(q)
  const { data, loading, error, reload } = useLoad(() => api.customers({ q: dq, limit: 200 }), [dq])
  const [modal, setModal] = useState(null) // {type:'edit'|'view', customer?}
  const done = () => { setModal(null); reload() }

  async function remove(c) {
    if (!window.confirm(`Delete ${c.name}?`)) return
    try { await api.deleteCustomer(c.id); toast('Customer deleted'); reload() } catch (e) { toast(e.message, 'err') }
  }

  return (
    <>
      <PageHead title="Customers" sub="Saved automatically when you create an invoice.">
        <button className="btn primary" onClick={() => setModal({ type: 'edit' })}>+ Add customer</button>
      </PageHead>
      <div className="toolbar"><input placeholder="Search name or phone…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <ErrorNote message={error} onRetry={reload} />

      <div className="card tablewrap">
        {loading && !data ? <Spinner /> : !data?.length ? (
          <Empty title={q ? 'No matching customers' : 'No customers yet'} hint={q ? undefined : 'They appear here after your first invoice.'} />
        ) : (
          <table className="rtable">
            <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th /></tr></thead>
            <tbody>
              {data.map((c) => (
                <tr key={c.id} className="click" onClick={() => setModal({ type: 'view', customer: c })}>
                  <td data-label="Name" className="strong">{c.name}</td>
                  <td data-label="Phone" className="mono">{c.phone}</td>
                  <td data-label="Email" className="muted">{c.email || '—'}</td>
                  <td data-label="" className="r nowrap" onClick={(e) => e.stopPropagation()}>
                    <button className="btn sm" onClick={() => setModal({ type: 'edit', customer: c })}>Edit</button>{' '}
                    <button className="btn sm danger" onClick={() => remove(c)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modal?.type === 'edit' && (
        <Modal title={modal.customer ? 'Edit customer' : 'Add customer'} onClose={() => setModal(null)}>
          <CustomerForm customer={modal.customer} onDone={done} />
        </Modal>
      )}
      {modal?.type === 'view' && (
        <Modal title={modal.customer.name} onClose={() => setModal(null)}>
          <History customer={modal.customer} cur={cur} />
        </Modal>
      )}
    </>
  )
}
