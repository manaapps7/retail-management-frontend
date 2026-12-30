import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { dateTime, money, moneyCompact, num, relativeDate, useDebounced, useInfiniteList, useLoad, whatsappHref } from '../util.js'
import {
  Avatar,
  Badge,
  DatePicker,
  DetailHeroSkeleton,
  Empty,
  ErrorNote,
  Icon,
  InfiniteScrollSentinel,
  Modal,
  SearchInput,
  Select,
  StatCardsSkeleton,
  statusKind,
  TableSkeleton,
  useConfirm,
  useToast,
} from '../ui.jsx'
import { CustomerForm } from './Customers.jsx'

const PAYMENT_METHODS = ['Cash', 'UPI', 'Card', 'Bank transfer', 'Other']

export default function CustomerDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { me } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const cur = me.business.currency

  const [editing, setEditing] = useState(false)
  const [invQ, setInvQ] = useState('')
  const [invStatus, setInvStatus] = useState('')
  const [invMethod, setInvMethod] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [invSort, setInvSort] = useState('newest')
  const dInvQ = useDebounced(invQ)

  const seeded = location.state?.customer && String(location.state.customer.id) === String(id)
    ? location.state.customer
    : null

  const { data: fetchedCustomer, loading: loadingCustomer, error: custError, reload: reloadCustomer } = useLoad(
    () => api.customer(id),
    [id],
  )
  const customer = fetchedCustomer || seeded || null

  const {
    items: invoices,
    total: invTotal,
    hasMore: invHasMore,
    loading: loadingInv,
    loadingMore: loadingMoreInv,
    error: invError,
    loadMore: loadMoreInv,
    reload: reloadInvoices,
  } = useInfiniteList(
    ({ limit, offset }) => api.customerInvoices(id, {
      q: dInvQ,
      status: invStatus,
      payment_method: invMethod,
      date_from: dateFrom,
      date_to: dateTo,
      sort: invSort,
      limit,
      offset,
    }),
    [id, dInvQ, invStatus, invMethod, dateFrom, dateTo, invSort],
    { pageSize: 20 },
  )

  const hasFilters = Boolean(invQ || invStatus || invMethod || dateFrom || dateTo)
  const clearFilters = () => {
    setInvQ('')
    setInvStatus('')
    setInvMethod('')
    setDateFrom('')
    setDateTo('')
  }

  const liveCount = num(customer?.invoice_count)
  const totalSpent = num(customer?.total_spent)
  const pendingDue = num(customer?.pending_due)
  const avgBill = liveCount > 0 ? totalSpent / liveCount : 0
  const lastAt = customer?.last_invoice_at || null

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
    const ok = await confirm({
      title: `Delete "${customer.name}"?`,
      message: 'This customer will be removed from your directory.',
      detail: 'Customers with existing invoices cannot be deleted.',
      confirmText: 'Yes, delete',
      cancelText: 'Keep customer',
      tone: 'danger',
    })
    if (!ok) return
    try {
      await api.deleteCustomer(customer.id)
      toast('Customer deleted')
      navigate('/customers', { replace: true })
    } catch (e) {
      toast(e.message, 'err')
    }
  }

  if (loadingCustomer && !customer) {
    return (
      <>
        <Link to="/customers" className="back-link">
          <Icon name="arrowLeft" size={16} /> Back to Customers
        </Link>
        <DetailHeroSkeleton />
        <StatCardsSkeleton count={4} />
        <div className="card" style={{ overflow: 'hidden' }}>
          <TableSkeleton rows={5} cols={4} />
        </div>
      </>
    )
  }

  if (!customer && !loadingCustomer) {
    return (
      <>
        <Link to="/customers" className="back-link">
          <Icon name="arrowLeft" size={16} /> Back to Customers
        </Link>
        <div className="card">
          <ErrorNote message={custError} onRetry={reloadCustomer} />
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
              {liveCount >= 2 && <Badge kind="green" dot>Repeat buyer</Badge>}
            </div>
            <p>
              <span className="mono">{customer.phone}</span>
              {lastAt && <> · Last billed {relativeDate(lastAt)}</>}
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
            <b>{moneyCompact(totalSpent, cur)}</b>
            <small>All live bills</small>
          </div>
        </div>
        <div className="card stat blue">
          <div className="stat-top">
            <span>Invoices</span>
            <div className="stat-ico"><Icon name="invoices" size={17} /></div>
          </div>
          <div>
            <b>{liveCount}</b>
            <small>Active bills</small>
          </div>
        </div>
        <div className="card stat amber">
          <div className="stat-top">
            <span>Pending due</span>
            <div className="stat-ico"><Icon name="clock" size={17} /></div>
          </div>
          <div>
            <b>{moneyCompact(pendingDue, cur)}</b>
            <small>Awaiting payment</small>
          </div>
        </div>
        <div className="card stat green">
          <div className="stat-top">
            <span>Average bill</span>
            <div className="stat-ico"><Icon name="trendUp" size={17} /></div>
          </div>
          <div>
            <b>{moneyCompact(avgBill, cur)}</b>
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

        <div className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head">
            <div>
              <h2>Invoice history</h2>
              <p>{invTotal} matching {invTotal === 1 ? 'invoice' : 'invoices'} for {customer.name}</p>
            </div>
            <button
              type="button"
              className="btn sm soft"
              onClick={() => navigate(`/invoices?new=1&phone=${encodeURIComponent(customer.phone)}&name=${encodeURIComponent(customer.name)}`)}
            >
              <Icon name="plus" size={14} strokeWidth={2.4} /> New invoice
            </button>
          </div>

          <div style={{ padding: '14px 20px 0' }}>
            <div className="filter-row" style={{ marginBottom: 12 }}>
              <SearchInput value={invQ} onChange={setInvQ} placeholder="Search invoice #…" />
              <Select
                value={invStatus}
                onChange={setInvStatus}
                ariaLabel="Filter by status"
                searchable={false}
                options={[
                  { value: '', label: 'All statuses' },
                  { value: 'issued', label: 'Issued' },
                  { value: 'paid', label: 'Paid' },
                  { value: 'cancelled', label: 'Cancelled' },
                ]}
              />
              <Select
                value={invMethod}
                onChange={setInvMethod}
                ariaLabel="Filter by payment method"
                searchable={false}
                options={[
                  { value: '', label: 'All methods' },
                  ...PAYMENT_METHODS.map((m) => ({ value: m, label: m })),
                  { value: 'none', label: 'Unspecified' },
                ]}
              />
              <DatePicker
                label="From"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={setDateFrom}
                ariaLabel="From date"
              />
              <DatePicker
                label="To"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={setDateTo}
                ariaLabel="To date"
              />
              <Select
                value={invSort}
                onChange={setInvSort}
                align="right"
                ariaLabel="Sort invoices"
                searchable={false}
                options={[
                  { value: 'newest', label: 'Newest' },
                  { value: 'oldest', label: 'Oldest' },
                  { value: 'highest', label: 'Highest' },
                  { value: 'lowest', label: 'Lowest' },
                ]}
              />
              {hasFilters && (
                <button type="button" className="btn sm ghost" onClick={clearFilters}>
                  <Icon name="x" size={14} /> Clear
                </button>
              )}
            </div>
          </div>

          <ErrorNote message={invError} onRetry={reloadInvoices} />

          {loadingInv && !invoices.length ? (
            <TableSkeleton rows={5} cols={4} />
          ) : !invoices.length ? (
            <Empty
              icon="invoices"
              title={hasFilters ? 'No matching invoices' : 'No invoices yet'}
              hint={hasFilters ? 'Try clearing or adjusting your filters.' : 'Create an invoice for this customer to see their billing history here.'}
              action={hasFilters ? (
                <button type="button" className="btn soft sm" onClick={clearFilters}>Clear filters</button>
              ) : (
                <button
                  type="button"
                  className="btn primary sm"
                  onClick={() => navigate(`/invoices?new=1&phone=${encodeURIComponent(customer.phone)}&name=${encodeURIComponent(customer.name)}`)}
                >
                  <Icon name="plus" size={15} /> Create invoice
                </button>
              )}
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
                        {inv.payment_method && <div className="pm-pill">{inv.payment_method}</div>}
                      </td>
                      <td data-label="Total" className="r mono strong nowrap">{money(inv.total, cur)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <InfiniteScrollSentinel
                hasMore={invHasMore}
                loadingMore={loadingMoreInv}
                onLoadMore={loadMoreInv}
                shown={invoices.length}
                total={invTotal}
                label="invoices"
              />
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
