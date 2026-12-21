import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { clean, dateTime, money, moneyCompact, normalizePhone, num, relativeDate, useDebounced, useLoad } from '../util.js'
import { Avatar, Badge, Empty, ErrorNote, Field, Icon, Modal, PageHead, SearchInput, Spinner, statusKind, useToast } from '../ui.jsx'

function CustomerForm({ customer, onDone, onClose }) {
  const toast = useToast()
  const [f, setF] = useState({
    name: customer?.name ?? '',
    phone: customer?.phone ?? '',
    email: customer?.email ?? '',
    address: customer?.address ?? '',
  })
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
      <div className="grid2">
        <Field label="Full name *">
          <input required value={f.name} onChange={set('name')} placeholder="Aarav Sharma" autoFocus />
        </Field>
        <Field label="Phone number *" hint="Used to match returning buyers.">
          <input required value={f.phone} onChange={set('phone')} placeholder="+91 98765 43210" />
        </Field>
      </div>
      <Field label="Email address">
        <input type="email" value={f.email} onChange={set('email')} placeholder="customer@example.com" />
      </Field>
      <Field label="Billing address">
        <textarea value={f.address} onChange={set('address')} placeholder="Street, area, city, PIN code" />
      </Field>
      <div className="actions">
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={busy}>
          {busy ? 'Saving…' : customer ? 'Save changes' : 'Add customer'}
        </button>
      </div>
    </form>
  )
}

function CustomerDrawer({ customer, cur, onEdit, onDelete, onClose }) {
  const navigate = useNavigate()
  const toast = useToast()
  const { data, loading, error } = useLoad(() => api.customerInvoices(customer.id), [customer.id])

  const summary = useMemo(() => {
    const list = data || []
    const live = list.filter((i) => i.status !== 'cancelled')
    const spent = live.reduce((t, i) => t + num(i.total), 0)
    const due = live.filter((i) => i.status === 'issued').reduce((t, i) => t + num(i.total), 0)
    return { count: live.length, spent, due, avg: live.length ? spent / live.length : 0 }
  }, [data])

  const copyPhone = async () => {
    try {
      await navigator.clipboard.writeText(customer.phone)
      toast('Phone number copied')
    } catch {
      toast('Could not copy phone number', 'err')
    }
  }

  const digits = String(customer.phone || '').replace(/\D/g, '')
  const waHref = digits ? `https://wa.me/${digits.length === 10 ? '91' + digits : digits}` : null

  return (
    <>
      <div className="profile-hero">
        <Avatar name={customer.name} size={52} />
        <div className="info">
          <h4>{customer.name}</h4>
          <p>{customer.phone}</p>
        </div>
        <button type="button" className="btn sm" onClick={onEdit}>
          <Icon name="edit" size={14} /> Edit
        </button>
      </div>

      <div className="profile-actions">
        <button
          type="button"
          className="btn primary sm"
          onClick={() => {
            onClose()
            navigate(`/invoices?new=1&phone=${encodeURIComponent(customer.phone)}&name=${encodeURIComponent(customer.name)}`)
          }}
        >
          <Icon name="plus" size={14} strokeWidth={2.4} /> New invoice
        </button>
        <a href={`tel:${customer.phone}`} className="btn sm">
          <Icon name="phone" size={14} /> Call
        </a>
        {waHref && (
          <a href={waHref} target="_blank" rel="noreferrer" className="btn sm">
            <Icon name="message" size={14} /> WhatsApp
          </a>
        )}
        <button type="button" className="btn sm" onClick={copyPhone}>
          <Icon name="copy" size={14} /> Copy
        </button>
        <button type="button" className="btn sm danger" onClick={onDelete}>
          <Icon name="trash" size={14} /> Delete
        </button>
      </div>

      <div className="profile-kpis">
        <div className="pkpi">
          <span>Total spent</span>
          <b>{moneyCompact(summary.spent, cur)}</b>
        </div>
        <div className="pkpi">
          <span>Invoices</span>
          <b>{summary.count}</b>
        </div>
        <div className={'pkpi' + (summary.due > 0 ? ' amber' : '')}>
          <span>Pending</span>
          <b>{moneyCompact(summary.due, cur)}</b>
        </div>
      </div>

      <div className="info-card">
        <div className="info-row">
          <Icon name="phone" size={15} />
          <div>
            <div className="lbl">Phone</div>
            <div className="val mono">{customer.phone}</div>
          </div>
        </div>
        <div className="info-row">
          <Icon name="mail" size={15} />
          <div>
            <div className="lbl">Email</div>
            <div className="val">{customer.email || <span className="muted">Not provided</span>}</div>
          </div>
        </div>
        <div className="info-row">
          <Icon name="mapPin" size={15} />
          <div>
            <div className="lbl">Address</div>
            <div className="val">{customer.address || <span className="muted">Not provided</span>}</div>
          </div>
        </div>
      </div>

      <div className="row-between" style={{ marginBottom: 10 }}>
        <h4 style={{ fontSize: 14, fontWeight: 650 }}>Invoice history</h4>
        {summary.count > 0 && <span className="muted" style={{ fontSize: 12 }}>Avg {moneyCompact(summary.avg, cur)}</span>}
      </div>

      <ErrorNote message={error} />
      {loading ? <Spinner /> : !data?.length ? (
        <div className="card">
          <Empty
            icon="invoices"
            title="No invoices yet"
            hint="Invoices billed to this customer will appear here."
          />
        </div>
      ) : (
        <div className="card" style={{ overflow: 'hidden' }}>
          {data.map((inv, idx) => (
            <div
              key={inv.id}
              className="watch-item"
              style={{ cursor: 'pointer', borderTop: idx === 0 ? 0 : undefined }}
              onClick={() => {
                onClose()
                navigate(`/invoices?view=${inv.id}`)
              }}
            >
              <div className="watch-main">
                <b>{inv.invoice_number}</b>
                <small>{dateTime(inv.created_at)}</small>
              </div>
              <div className="watch-right">
                <span className="mono strong" style={{ fontSize: 13.5 }}>{money(inv.total, cur)}</span>
                <Badge kind={statusKind[inv.status]} dot>{inv.status}</Badge>
              </div>
            </div>
          ))}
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
  const [filter, setFilter] = useState('all') // all | repeat | email | no_invoices
  const [sort, setSort] = useState('recent') // recent | name | spent | orders
  const [view, setView] = useState('table') // table | grid
  const [modal, setModal] = useState(null) // {type:'edit'|'view', customer?}

  const dq = useDebounced(q)
  const { data: customers, loading, error, reload } = useLoad(() => api.customers({ q: dq, limit: 200 }), [dq])
  const { data: invoices, reload: reloadInvoices } = useLoad(() => api.invoices({ limit: 200 }), [])

  const enriched = useMemo(() => {
    const byPhone = {}
    const byId = {}
    for (const inv of invoices || []) {
      if (inv.status === 'cancelled') continue
      const amt = num(inv.total)
      const ts = inv.created_at ? new Date(inv.created_at).getTime() : 0
      const add = (map, key) => {
        if (!key) return
        if (!map[key]) map[key] = { count: 0, spent: 0, due: 0, lastAt: null, lastTs: 0 }
        map[key].count += 1
        map[key].spent += amt
        if (inv.status === 'issued') map[key].due += amt
        if (ts > map[key].lastTs) { map[key].lastTs = ts; map[key].lastAt = inv.created_at }
      }
      if (inv.customer_id) add(byId, inv.customer_id)
      const np = normalizePhone(inv.customer_phone)
      if (np) add(byPhone, np)
    }

    return (customers || []).map((c) => {
      const stats = byId[c.id] || byPhone[normalizePhone(c.phone)] || { count: 0, spent: 0, due: 0, lastAt: null, lastTs: 0 }
      return { ...c, ...stats }
    })
  }, [customers, invoices])

  const kpis = useMemo(() => {
    const total = enriched.length
    const withEmail = enriched.filter((c) => !!c.email).length
    const repeat = enriched.filter((c) => c.count >= 2).length
    const totalSpent = enriched.reduce((t, c) => t + c.spent, 0)
    const noInvoices = enriched.filter((c) => c.count === 0).length
    return { total, withEmail, repeat, totalSpent, noInvoices }
  }, [enriched])

  const rows = useMemo(() => {
    let list = enriched
    if (filter === 'repeat') list = list.filter((c) => c.count >= 2)
    else if (filter === 'email') list = list.filter((c) => !!c.email)
    else if (filter === 'no_invoices') list = list.filter((c) => c.count === 0)

    const out = [...list]
    if (sort === 'name') out.sort((a, b) => (a.name || '').localeCompare(b.name || ''))
    else if (sort === 'spent') out.sort((a, b) => b.spent - a.spent)
    else if (sort === 'orders') out.sort((a, b) => b.count - a.count)
    else out.sort((a, b) => (b.lastTs || 0) - (a.lastTs || 0))
    return out
  }, [enriched, filter, sort])

  const done = () => {
    setModal(null)
    reload()
    reloadInvoices()
  }

  async function remove(c) {
    if (!window.confirm(`Delete "${c.name}"?`)) return
    try {
      await api.deleteCustomer(c.id)
      toast('Customer deleted')
      setModal(null)
      reload()
    } catch (e) {
      toast(e.message, 'err')
    }
  }

  return (
    <>
      <PageHead title="Customers" sub="View profiles, spending history, and contact details in one place.">
        <button className="btn primary" onClick={() => setModal({ type: 'edit' })}>
          <Icon name="plus" size={16} strokeWidth={2.4} />
          Add customer
        </button>
      </PageHead>

      <div className="stats">
        <div className="card stat accent">
          <div className="stat-top">
            <span>Total customers</span>
            <div className="stat-ico"><Icon name="customers" size={17} /></div>
          </div>
          <div>
            <b>{kpis.total}</b>
            <small>{dq ? 'Matching search' : 'Saved in directory'}</small>
          </div>
        </div>
        <div className="card stat green">
          <div className="stat-top">
            <span>Repeat buyers</span>
            <div className="stat-ico"><Icon name="trendUp" size={17} /></div>
          </div>
          <div>
            <b>{kpis.repeat}</b>
            <small>2 or more invoices</small>
          </div>
        </div>
        <div className="card stat blue">
          <div className="stat-top">
            <span>Total revenue</span>
            <div className="stat-ico"><Icon name="wallet" size={17} /></div>
          </div>
          <div>
            <b>{moneyCompact(kpis.totalSpent, cur)}</b>
            <small>Across customer bills</small>
          </div>
        </div>
        <div className="card stat">
          <div className="stat-top">
            <span>With email</span>
            <div className="stat-ico"><Icon name="mail" size={17} /></div>
          </div>
          <div>
            <b>{kpis.withEmail}</b>
            <small>{kpis.total ? `${Math.round((kpis.withEmail / kpis.total) * 100)}% coverage` : '—'}</small>
          </div>
        </div>
      </div>

      <div className="toolbar" style={{ justifyContent: 'space-between' }}>
        <div className="row" style={{ flex: '1 1 320px' }}>
          <SearchInput value={q} onChange={setQ} placeholder="Search name, phone or email…" />
          <div className="chips" role="tablist" aria-label="Filter customers">
            {[
              ['all', 'All', kpis.total],
              ['repeat', 'Repeat', kpis.repeat],
              ['email', 'Has email', kpis.withEmail],
              ['no_invoices', 'No bills', kpis.noInvoices],
            ].map(([id, label, count]) => (
              <button
                key={id}
                type="button"
                className={'chip' + (filter === id ? ' on' : '')}
                onClick={() => setFilter(id)}
              >
                {label} <span className="count">{count}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="row">
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort customers">
            <option value="recent">Sort: Recent activity</option>
            <option value="spent">Sort: Highest spend</option>
            <option value="orders">Sort: Most invoices</option>
            <option value="name">Sort: Name (A–Z)</option>
          </select>
          <div className="view-toggle" role="group" aria-label="View layout">
            <button type="button" className={view === 'table' ? 'on' : ''} onClick={() => setView('table')} title="Table view">
              <Icon name="list" size={15} />
            </button>
            <button type="button" className={view === 'grid' ? 'on' : ''} onClick={() => setView('grid')} title="Card view">
              <Icon name="grid" size={15} />
            </button>
          </div>
        </div>
      </div>

      <ErrorNote message={error} onRetry={reload} />

      {loading && !customers ? (
        <div className="card"><Spinner /></div>
      ) : !rows.length ? (
        <div className="card">
          <Empty
            icon="customers"
            title={q || filter !== 'all' ? 'No matching customers' : 'No customers yet'}
            hint={q || filter !== 'all' ? 'Try clearing your search or switching filters.' : 'Customers are saved automatically when you issue an invoice, or add one manually.'}
            action={!q && filter === 'all' ? (
              <button className="btn primary" onClick={() => setModal({ type: 'edit' })}>
                <Icon name="plus" size={16} /> Add customer
              </button>
            ) : undefined}
          />
        </div>
      ) : view === 'table' ? (
        <div className="card tablewrap">
          <table className="rtable">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Phone</th>
                <th className="r">Invoices</th>
                <th className="r">Total spent</th>
                <th>Last visit</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="click" onClick={() => setModal({ type: 'view', customer: c })}>
                  <td data-label="Customer">
                    <div className="cell-person">
                      <Avatar name={c.name} size={36} />
                      <div className="meta">
                        <b>{c.name}</b>
                        <small>{c.email || c.address || 'No email added'}</small>
                      </div>
                    </div>
                  </td>
                  <td data-label="Phone" className="mono nowrap">{c.phone}</td>
                  <td data-label="Invoices" className="r">
                    {c.count > 0 ? (
                      <Badge kind={c.count >= 2 ? 'green' : 'blue'}>{c.count} {c.count === 1 ? 'bill' : 'bills'}</Badge>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td data-label="Total spent" className="r mono strong nowrap">
                    {c.spent > 0 ? money(c.spent, cur) : <span className="muted">—</span>}
                    {c.due > 0 && <div style={{ fontSize: 11.5, color: 'var(--amber)', fontWeight: 500 }}>{moneyCompact(c.due, cur)} due</div>}
                  </td>
                  <td data-label="Last visit" className="muted nowrap">
                    {c.lastAt ? relativeDate(c.lastAt) : '—'}
                  </td>
                  <td data-label="" className="r nowrap" onClick={(e) => e.stopPropagation()}>
                    <div className="row-actions">
                      <button type="button" className="icon-btn sm" title="View profile" onClick={() => setModal({ type: 'view', customer: c })}>
                        <Icon name="eye" size={16} />
                      </button>
                      <button type="button" className="icon-btn sm" title="Edit customer" onClick={() => setModal({ type: 'edit', customer: c })}>
                        <Icon name="edit" size={15} />
                      </button>
                      <button type="button" className="icon-btn sm danger" title="Delete customer" onClick={() => remove(c)}>
                        <Icon name="trash" size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="cust-grid">
          {rows.map((c) => (
            <div key={c.id} className="card cust-card" onClick={() => setModal({ type: 'view', customer: c })}>
              <div className="cust-card-head">
                <Avatar name={c.name} size={42} />
                <div className="info">
                  <b>{c.name}</b>
                  <small>{c.lastAt ? `Last billed ${relativeDate(c.lastAt)}` : 'No invoices yet'}</small>
                </div>
                {c.count >= 2 && <Badge kind="green">Repeat</Badge>}
              </div>

              <div className="cust-card-meta">
                <div><Icon name="phone" size={14} className="muted" /><span className="mono">{c.phone}</span></div>
                {c.email && <div><Icon name="mail" size={14} className="muted" /><span>{c.email}</span></div>}
                {c.address && <div><Icon name="mapPin" size={14} className="muted" /><span>{c.address}</span></div>}
              </div>

              <div className="cust-card-stats">
                <div>
                  <span>Total spent</span>
                  <b>{moneyCompact(c.spent, cur)}</b>
                </div>
                <div>
                  <span>Invoices</span>
                  <b>{c.count}</b>
                </div>
              </div>

              <div className="cust-card-foot" onClick={(e) => e.stopPropagation()}>
                <button type="button" className="btn sm soft" onClick={() => setModal({ type: 'view', customer: c })}>
                  View profile
                </button>
                <div className="row-actions">
                  <button type="button" className="icon-btn sm" title="Edit" onClick={() => setModal({ type: 'edit', customer: c })}>
                    <Icon name="edit" size={15} />
                  </button>
                  <button type="button" className="icon-btn sm danger" title="Delete" onClick={() => remove(c)}>
                    <Icon name="trash" size={15} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modal?.type === 'edit' && (
        <Modal
          title={modal.customer ? 'Edit customer' : 'Add customer'}
          subtitle={modal.customer ? 'Update contact and billing details.' : 'Save a new customer to your directory.'}
          onClose={() => setModal(null)}
        >
          <CustomerForm customer={modal.customer} onDone={done} onClose={() => setModal(null)} />
        </Modal>
      )}

      {modal?.type === 'view' && (
        <Modal
          drawer
          title="Customer profile"
          subtitle="Contact details & invoice history"
          onClose={() => setModal(null)}
        >
          <CustomerDrawer
            customer={modal.customer}
            cur={cur}
            onEdit={() => setModal({ type: 'edit', customer: modal.customer })}
            onDelete={() => remove(modal.customer)}
            onClose={() => setModal(null)}
          />
        </Modal>
      )}
    </>
  )
}
