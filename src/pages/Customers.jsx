import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { clean, money, moneyCompact, num, relativeDate, useDebounced, useInfiniteList } from '../util.js'
import {
  Avatar,
  Badge,
  CardGridSkeleton,
  Empty,
  ErrorNote,
  Field,
  Icon,
  InfiniteScrollSentinel,
  Modal,
  PageHead,
  SearchInput,
  StatCardsSkeleton,
  TableSkeleton,
  useFormValidation,
  useToast,
} from '../ui.jsx'

export function CustomerForm({ customer, onDone, onClose }) {
  const toast = useToast()
  const [f, setF] = useState({
    name: customer?.name ?? '',
    phone: customer?.phone ?? '',
    email: customer?.email ?? '',
    address: customer?.address ?? '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { errors, validate, clear } = useFormValidation()
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); clear(k) }

  async function submit(e) {
    e.preventDefault()
    if (!validate(e.currentTarget)) return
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
    <form className="stack" noValidate onSubmit={submit}>
      <ErrorNote message={error} />
      <div className="grid2">
        <Field label="Full name *" error={errors.name}>
          <input name="name" required value={f.name} onChange={set('name')} placeholder="Aarav Sharma" autoFocus />
        </Field>
        <Field label="Phone number *" error={errors.phone} hint="Used to match returning buyers.">
          <input name="phone" required value={f.phone} onChange={set('phone')} placeholder="+91 98765 43210" />
        </Field>
      </div>
      <Field label="Email address" error={errors.email}>
        <input name="email" type="email" value={f.email} onChange={set('email')} placeholder="customer@example.com" />
      </Field>
      <Field label="Billing address">
        <textarea name="address" value={f.address} onChange={set('address')} placeholder="Street, area, city, PIN code" />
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

export default function Customers() {
  const { me } = useAuth()
  const navigate = useNavigate()
  const cur = me.business.currency

  const [q, setQ] = useState('')
  const [sort, setSort] = useState('recent') // recent | name | spent | orders
  const [view, setView] = useState('table') // table | grid
  const [modal, setModal] = useState(null) // {type:'edit', customer?}

  const dq = useDebounced(q)
  const {
    items: rows,
    summary,
    total,
    hasMore,
    loading,
    loadingMore,
    error,
    loadMore,
    reload,
  } = useInfiniteList(
    ({ limit, offset }) => api.customers({ q: dq, sort, limit, offset }),
    [dq, sort],
    { pageSize: 25 },
  )

  const kpis = summary || { total: 0, repeat: 0, with_email: 0, no_invoices: 0, total_revenue: 0 }
  const hasFilters = Boolean(q || sort !== 'recent')

  const openCustomer = (c) => navigate(`/customers/${c.id}`, { state: { customer: c } })
  const clearFilters = () => { setQ(''); setSort('recent') }
  const done = () => { setModal(null); reload() }

  return (
    <>
      <PageHead title="Customers" sub="View profiles, spending history, and contact details. Click any customer to open details.">
        <button className="btn primary" onClick={() => setModal({ type: 'edit' })}>
          <Icon name="plus" size={16} strokeWidth={2.4} />
          Add customer
        </button>
      </PageHead>

      {loading && !summary ? (
        <StatCardsSkeleton count={4} />
      ) : summary && (
        <div className="stats">
          <div className="card stat accent">
            <div className="stat-top">
              <span>Total customers</span>
              <div className="stat-ico"><Icon name="customers" size={17} /></div>
            </div>
            <div>
              <b>{kpis.total}</b>
              <small>Saved in directory</small>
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
              <b>{moneyCompact(kpis.total_revenue, cur)}</b>
              <small>Across customer bills</small>
            </div>
          </div>
          <div className="card stat">
            <div className="stat-top">
              <span>With email</span>
              <div className="stat-ico"><Icon name="mail" size={17} /></div>
            </div>
            <div>
              <b>{kpis.with_email}</b>
              <small>{kpis.total ? `${Math.round((kpis.with_email / kpis.total) * 100)}% coverage` : '—'}</small>
            </div>
          </div>
        </div>
      )}

      <div className="toolbar" style={{ justifyContent: 'space-between' }}>
        <SearchInput value={q} onChange={setQ} placeholder="Search name, phone or email…" />

        <div className="row">
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort customers">
            <option value="recent">Sort: Recent activity</option>
            <option value="spent">Sort: Highest spend</option>
            <option value="orders">Sort: Most invoices</option>
            <option value="name">Sort: Name (A–Z)</option>
          </select>
          {hasFilters && (
            <button type="button" className="btn sm ghost" onClick={clearFilters}>
              <Icon name="x" size={14} /> Clear
            </button>
          )}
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

      {loading && !rows.length ? (
        view === 'grid' ? <CardGridSkeleton count={6} /> : <div className="card" style={{ overflow: 'hidden' }}><TableSkeleton rows={7} cols={5} withAvatar /></div>
      ) : !rows.length ? (
        <div className="card">
          <Empty
            icon="customers"
            title={q ? 'No matching customers' : 'No customers yet'}
            hint={q ? 'Try clearing your search.' : 'Customers are saved automatically when you issue an invoice, or add one manually.'}
            action={!q ? (
              <button className="btn primary" onClick={() => setModal({ type: 'edit' })}>
                <Icon name="plus" size={16} /> Add customer
              </button>
            ) : (
              <button className="btn soft" onClick={clearFilters}>Clear search</button>
            )}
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
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const count = num(c.invoice_count)
                const spent = num(c.total_spent)
                const due = num(c.pending_due)
                return (
                  <tr key={c.id} className="click" onClick={() => openCustomer(c)}>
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
                      {count > 0 ? (
                        <Badge kind={count >= 2 ? 'green' : 'blue'}>{count} {count === 1 ? 'bill' : 'bills'}</Badge>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td data-label="Total spent" className="r mono strong nowrap">
                      {spent > 0 ? money(spent, cur) : <span className="muted">—</span>}
                      {due > 0 && <div style={{ fontSize: 11.5, color: 'var(--amber)', fontWeight: 500 }}>{moneyCompact(due, cur)} due</div>}
                    </td>
                    <td data-label="Last visit" className="muted nowrap">
                      {c.last_invoice_at ? relativeDate(c.last_invoice_at) : '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <InfiniteScrollSentinel
            hasMore={hasMore}
            loadingMore={loadingMore}
            onLoadMore={loadMore}
            shown={rows.length}
            total={total}
            label="customers"
          />
        </div>
      ) : (
        <>
          <div className="cust-grid">
            {rows.map((c) => {
              const count = num(c.invoice_count)
              const spent = num(c.total_spent)
              return (
                <div key={c.id} className="card cust-card" onClick={() => openCustomer(c)}>
                  <div className="cust-card-head">
                    <Avatar name={c.name} size={42} />
                    <div className="info">
                      <b>{c.name}</b>
                      <small>{c.last_invoice_at ? `Last billed ${relativeDate(c.last_invoice_at)}` : 'No invoices yet'}</small>
                    </div>
                    {count >= 2 && <Badge kind="green">Repeat</Badge>}
                  </div>

                  <div className="cust-card-meta">
                    <div><Icon name="phone" size={14} className="muted" /><span className="mono">{c.phone}</span></div>
                    {c.email && <div><Icon name="mail" size={14} className="muted" /><span>{c.email}</span></div>}
                    {c.address && <div><Icon name="mapPin" size={14} className="muted" /><span>{c.address}</span></div>}
                  </div>

                  <div className="cust-card-stats">
                    <div>
                      <span>Total spent</span>
                      <b>{moneyCompact(spent, cur)}</b>
                    </div>
                    <div>
                      <span>Invoices</span>
                      <b>{count}</b>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
          <div className="card" style={{ marginTop: 16, overflow: 'hidden' }}>
            <InfiniteScrollSentinel
              hasMore={hasMore}
              loadingMore={loadingMore}
              onLoadMore={loadMore}
              shown={rows.length}
              total={total}
              label="customers"
            />
          </div>
        </>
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
    </>
  )
}
