import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { dateTime, money, moneyCompact, num, relativeDate, useLoad, whatsappHref } from '../util.js'
import { Avatar, Badge, Empty, ErrorNote, Icon, Modal, Spinner, statusKind, useToast } from '../ui.jsx'
import { CustomerForm } from './Customers.jsx'

export default function CustomerDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { me } = useAuth()
  const toast = useToast()
  const cur = me.business.currency

  const [editing, setEditing] = useState(false)
  const seeded = location.state?.customer && String(location.state.customer.id) === String(id)
    ? location.state.customer
    : null

  const { data: list, loading: loadingList, error: listError, reload: reloadCustomer } = useLoad(
    () => api.customers({ limit: 200 }),
    [id],
  )
  const { data: invoices, loading: loadingInv, error: invError, reload: reloadInvoices } = useLoad(
    () => api.customerInvoices(id),
    [id],
  )

  const customer = useMemo(() => {
    const found = (list || []).find((c) => String(c.id) === String(id))
    return found || seeded || null
  }, [list, id, seeded])

  const summary = useMemo(() => {
    const all = invoices || []
    const live = all.filter((i) => i.status !== 'cancelled')
    const paid = live.filter((i) => i.status === 'paid')
    const issued = live.filter((i) => i.status === 'issued')
    const spent = live.reduce((t, i) => t + num(i.total), 0)
    const due = issued.reduce((t, i) => t + num(i.total), 0)
    const last = [...all].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0] || null
    return {
      totalCount: all.length,
      count: live.length,
      paidCount: paid.length,
      dueCount: issued.length,
      spent,
      due,
      avg: live.length ? spent / live.length : 0,
      lastAt: last?.created_at || null,
    }
  }, [invoices])

  const copyPhone = async () => {
    if (!customer?.phone) return
    try {
      await navigator.clipboard.writeText(customer.phone)
      toast('Phone number copied')
    } catch {
      toast('Could not copy phone number', 'err')
    }
  }

  async function remove() {
    if (!customer) return
    if (!window.confirm(`Delete "${customer.name}"?`)) return
    try {
      await api.deleteCustomer(customer.id)
      toast('Customer deleted')
      navigate('/customers', { replace: true })
    } catch (e) {
      toast(e.message, 'err')
    }
  }

  if (loadingList && !customer) {
    return (
      <>
        <Link to="/customers" className="back-link">
          <Icon name="arrowLeft" size={16} /> Back to Customers
        </Link>
        <div className="card"><Spinner /></div>
      </>
    )
  }

  if (!customer && !loadingList) {
    return (
      <>
        <Link to="/customers" className="back-link">
          <Icon name="arrowLeft" size={16} /> Back to Customers
        </Link>
        <div className="card">
          <ErrorNote message={listError} onRetry={reloadCustomer} />
          <Empty
            icon="customers"
            title="Customer not found"
            hint="This customer may have been deleted or the link is invalid."
            action={<Link to="/customers" className="btn primary">Go to Customers</Link>}
          />
        </div>
      </>
    )
  }

  const waHref = whatsappHref(customer.phone)

  return (
    <>
      <Link to="/customers" className="back-link">
        <Icon name="arrowLeft" size={16} /> Back to Customers
      </Link>

      <div className="cust-hero">
        <div className="cust-hero-main">
          <Avatar name={customer.name} size={62} />
          <div className="cust-hero-info">
            <div className="row" style={{ gap: 10 }}>
              <h1>{customer.name}</h1>
              {summary.count >= 2 && <Badge kind="green" dot>Repeat buyer</Badge>}
            </div>
            <p>
              <span className="mono">{customer.phone}</span>
              {summary.lastAt && <> · Last billed {relativeDate(summary.lastAt)}</>}
            </p>
          </div>
        </div>

        <div className="row cust-hero-actions">
          <button
            type="button"
            className="btn primary sm"
            onClick={() => navigate(`/invoices?new=1&phone=${encodeURIComponent(customer.phone)}&name=${encodeURIComponent(customer.name)}`)}
          >
            <Icon name="plus" size={15} strokeWidth={2.4} /> New invoice
          </button>
          <a href={`tel:${customer.phone}`} className="btn sm">
            <Icon name="phone" size={14} /> Call
          </a>
          {waHref && (
            <a href={waHref} target="_blank" rel="noreferrer" className="btn whatsapp sm">
              <Icon name="message" size={14} /> WhatsApp
            </a>
          )}
          <button type="button" className="btn sm" onClick={copyPhone}>
            <Icon name="copy" size={14} /> Copy
          </button>
          <button type="button" className="btn sm" onClick={() => setEditing(true)}>
            <Icon name="edit" size={14} /> Edit
          </button>
          <button type="button" className="btn sm danger" onClick={remove}>
            <Icon name="trash" size={14} /> Delete
          </button>
        </div>
      </div>

      <div className="stats">
        <div className="card stat accent">
          <div className="stat-top">
            <span>Total spent</span>
            <div className="stat-ico"><Icon name="wallet" size={17} /></div>
          </div>
          <div>
            <b>{moneyCompact(summary.spent, cur)}</b>
            <small>{summary.paidCount} paid bills</small>
          </div>
        </div>
        <div className="card stat blue">
          <div className="stat-top">
            <span>Invoices</span>
            <div className="stat-ico"><Icon name="invoices" size={17} /></div>
          </div>
          <div>
            <b>{summary.count}</b>
            <small>{summary.totalCount - summary.count > 0 ? `${summary.totalCount - summary.count} cancelled` : 'Active bills'}</small>
          </div>
        </div>
        <div className="card stat amber">
          <div className="stat-top">
            <span>Pending due</span>
            <div className="stat-ico"><Icon name="clock" size={17} /></div>
          </div>
          <div>
            <b>{moneyCompact(summary.due, cur)}</b>
            <small>{summary.dueCount} awaiting payment</small>
          </div>
        </div>
        <div className="card stat green">
          <div className="stat-top">
            <span>Average bill</span>
            <div className="stat-ico"><Icon name="trendUp" size={17} /></div>
          </div>
          <div>
            <b>{moneyCompact(summary.avg, cur)}</b>
            <small>Per live invoice</small>
          </div>
        </div>
      </div>

      <div className="cust-detail-grid">
        <div className="card">
          <div className="card-head">
            <div>
              <h2>Contact details</h2>
              <p>Saved customer information</p>
            </div>
            <button type="button" className="btn sm ghost" onClick={() => setEditing(true)}>
              <Icon name="edit" size={14} /> Edit
            </button>
          </div>
          <div className="card-body">
            <div className="info-card" style={{ marginBottom: 0 }}>
              <div className="info-row">
                <Icon name="phone" size={16} />
                <div>
                  <div className="lbl">Phone</div>
                  <div className="val mono">{customer.phone}</div>
                </div>
              </div>
              <div className="info-row">
                <Icon name="mail" size={16} />
                <div>
                  <div className="lbl">Email</div>
                  <div className="val">{customer.email || <span className="muted">Not provided</span>}</div>
                </div>
              </div>
              <div className="info-row">
                <Icon name="mapPin" size={16} />
                <div>
                  <div className="lbl">Billing address</div>
                  <div className="val">{customer.address || <span className="muted">Not provided</span>}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <h2>Invoice history</h2>
              <p>{summary.totalCount} {summary.totalCount === 1 ? 'invoice' : 'invoices'} for {customer.name}</p>
            </div>
            <button
              type="button"
              className="btn sm soft"
              onClick={() => navigate(`/invoices?new=1&phone=${encodeURIComponent(customer.phone)}&name=${encodeURIComponent(customer.name)}`)}
            >
              <Icon name="plus" size={14} strokeWidth={2.4} /> New invoice
            </button>
          </div>

          <ErrorNote message={invError} onRetry={reloadInvoices} />

          {loadingInv && !invoices ? (
            <Spinner />
          ) : !invoices?.length ? (
            <Empty
              icon="invoices"
              title="No invoices yet"
              hint="Create an invoice for this customer to see their billing history here."
              action={
                <button
                  type="button"
                  className="btn primary sm"
                  onClick={() => navigate(`/invoices?new=1&phone=${encodeURIComponent(customer.phone)}&name=${encodeURIComponent(customer.name)}`)}
                >
                  <Icon name="plus" size={15} /> Create invoice
                </button>
              }
            />
          ) : (
            <div className="tablewrap">
              <table className="rtable">
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Date</th>
                    <th>Status</th>
                    <th className="r">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => (
                    <tr
                      key={inv.id}
                      className="click"
                      onClick={() => navigate(`/invoices?view=${inv.id}`)}
                    >
                      <td data-label="Invoice" className="strong nowrap">{inv.invoice_number}</td>
                      <td data-label="Date" className="muted nowrap">
                        <div>{relativeDate(inv.created_at)}</div>
                        <div style={{ fontSize: 11.5 }}>{dateTime(inv.created_at)}</div>
                      </td>
                      <td data-label="Status">
                        <Badge kind={statusKind[inv.status]} dot>{inv.status}</Badge>
                      </td>
                      <td data-label="Total" className="r mono strong nowrap">{money(inv.total, cur)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {editing && (
        <Modal
          title="Edit customer"
          subtitle="Update contact and billing details."
          onClose={() => setEditing(false)}
        >
          <CustomerForm
            customer={customer}
            onClose={() => setEditing(false)}
            onDone={() => {
              setEditing(false)
              reloadCustomer()
            }}
          />
        </Modal>
      )}
    </>
  )
}
