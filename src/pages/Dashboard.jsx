import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { money, moneyCompact, num, qty, relativeDate, useLoad } from '../util.js'
import { Avatar, Badge, Empty, ErrorNote, Icon, Spinner, statusKind } from '../ui.jsx'

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

function Donut({ segments, size = 128, stroke = 16, centerLabel, centerValue }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const total = segments.reduce((a, s) => a + s.value, 0)
  let offset = 0
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="donut-svg" style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#f1f5f9" strokeWidth={stroke} />
        {total > 0 && segments.map((seg) => {
          if (seg.value <= 0) return null
          const dash = (seg.value / total) * c
          const el = (
            <circle
              key={seg.label}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={seg.color}
              strokeWidth={stroke}
              strokeDasharray={`${Math.max(0, dash - 2)} ${c}`}
              strokeDashoffset={-offset}
              strokeLinecap="butt"
            />
          )
          offset += dash
          return el
        })}
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center', pointerEvents: 'none' }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 750, letterSpacing: '-0.02em', color: 'var(--text)', lineHeight: 1.1 }}>{centerValue}</div>
          <div style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 500 }}>{centerLabel}</div>
        </div>
      </div>
    </div>
  )
}

function RevenueChart({ invoices, cur, range }) {
  const [hover, setHover] = useState(null)

  const buckets = useMemo(() => {
    const now = new Date()
    const out = []
    if (range === '7d') {
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
        const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
        out.push({ key, label: d.toLocaleDateString('en-IN', { weekday: 'short' }), title: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }), billed: 0, paid: 0, count: 0 })
      }
      const map = Object.fromEntries(out.map((b) => [b.key, b]))
      for (const inv of invoices) {
        if (inv.status === 'cancelled') continue
        const d = new Date(inv.created_at)
        const b = map[`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`]
        if (b) {
          b.billed += num(inv.total)
          if (inv.status === 'paid') b.paid += num(inv.total)
          b.count += 1
        }
      }
    } else {
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
        const key = `${d.getFullYear()}-${d.getMonth()}`
        out.push({ key, label: d.toLocaleDateString('en-IN', { month: 'short' }), title: d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }), billed: 0, paid: 0, count: 0 })
      }
      const map = Object.fromEntries(out.map((b) => [b.key, b]))
      for (const inv of invoices) {
        if (inv.status === 'cancelled') continue
        const d = new Date(inv.created_at)
        const b = map[`${d.getFullYear()}-${d.getMonth()}`]
        if (b) {
          b.billed += num(inv.total)
          if (inv.status === 'paid') b.paid += num(inv.total)
          b.count += 1
        }
      }
    }
    return out
  }, [invoices, range])

  const max = Math.max(1, ...buckets.map((b) => Math.max(b.billed, b.paid)))
  const hasAny = buckets.some((b) => b.billed > 0)

  if (!hasAny) {
    return (
      <Empty
        icon="trendUp"
        title="No sales data in this period"
        hint={range === '7d' ? 'Create an invoice today or switch to 6 months to view history.' : 'Start creating invoices to see your revenue chart.'}
      />
    )
  }

  return (
    <div className="chart-wrap">
      <div className="chart-legend">
        <span><i style={{ background: '#bae6fd' }} />Billed</span>
        <span><i style={{ background: '#0284c7' }} />Collected</span>
      </div>
      <div className="chart-bars">
        {buckets.map((b, i) => (
          <div
            key={b.key}
            className="chart-col"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          >
            {hover === i && (
              <div className="chart-tip">
                <b>{b.title} ({b.count} inv)</b>
                <span>Billed: {money(b.billed, cur)}</span>
                <span>Paid: {money(b.paid, cur)}</span>
              </div>
            )}
            <div className="chart-pair">
              <div className="chart-bar billed" style={{ height: `${b.billed > 0 ? Math.max(6, (b.billed / max) * 100) : 0}%` }} />
              <div className="chart-bar paid" style={{ height: `${b.paid > 0 ? Math.max(6, (b.paid / max) * 100) : 0}%` }} />
            </div>
          </div>
        ))}
      </div>
      <div className="chart-x">
        {buckets.map((b) => <span key={b.key}>{b.label}</span>)}
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { me } = useAuth()
  const navigate = useNavigate()
  const cur = me.business.currency
  const [range, setRange] = useState('7d')

  const { data, loading, error, reload } = useLoad(async () => {
    const [invoices, stock, customers] = await Promise.all([
      api.invoices({ limit: 200 }),
      api.stock({ limit: 200 }),
      api.customers({ limit: 200 }),
    ])
    return { invoices: invoices || [], stock: stock || [], customers: customers || [] }
  }, [])

  const stats = useMemo(() => {
    if (!data) return null
    const live = data.invoices.filter((i) => i.status !== 'cancelled')
    const paid = live.filter((i) => i.status === 'paid')
    const issued = live.filter((i) => i.status === 'issued')
    const cancelled = data.invoices.filter((i) => i.status === 'cancelled')
    const sum = (arr) => arr.reduce((t, x) => t + num(x.total), 0)

    const billedTotal = sum(live)
    const paidTotal = sum(paid)
    const dueTotal = sum(issued)
    const collectionRate = billedTotal > 0 ? Math.round((paidTotal / billedTotal) * 100) : 0

    const hasPaymentMethods = live.some((i) => Boolean(i.payment_method && String(i.payment_method).trim()))
    const methodMap = {}
    if (hasPaymentMethods) {
      for (const inv of live) {
        const m = inv.payment_method ? String(inv.payment_method).trim() : 'Not specified'
        methodMap[m] = (methodMap[m] || 0) + num(inv.total)
      }
    }
    const methods = Object.entries(methodMap).sort((a, b) => b[1] - a[1]).slice(0, 4)

    const lowStock = data.stock
      .filter((s) => num(s.quantity) <= 0 || (num(s.low_stock_threshold) > 0 && num(s.quantity) <= num(s.low_stock_threshold)))
      .sort((a, b) => num(a.quantity) - num(b.quantity))

    const recentInvoices = [...data.invoices]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, 6)

    const now = new Date()
    const todayBilled = live
      .filter((i) => {
        const d = new Date(i.created_at)
        return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
      })
      .reduce((t, x) => t + num(x.total), 0)

    return {
      billedTotal, paidTotal, dueTotal, collectionRate, todayBilled,
      liveCount: live.length, paidCount: paid.length, issuedCount: issued.length, cancelledCount: cancelled.length,
      customerCount: data.customers.length,
      stockCount: data.stock.length,
      lowStock, methods, hasPaymentMethods, recentInvoices,
    }
  }, [data])

  const todayLabel = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const displayName = me.business.owner_name || me.business.name

  return (
    <>
      <div className="pagehead">
        <div>
          <h1>{greeting()}, <span className="text-gradient">{displayName}</span></h1>
          <p>{todayLabel} · Overview for {me.business.name}</p>
        </div>
        <div className="row">
          <button type="button" className="btn" onClick={reload} title="Refresh dashboard">
            <Icon name="refresh" size={15} />
            Refresh
          </button>
          <Link to="/invoices?new=1" className="btn primary">
            <Icon name="plus" size={16} strokeWidth={2.4} />
            New invoice
          </Link>
        </div>
      </div>

      <ErrorNote message={error} onRetry={reload} />

      {loading && !data ? <Spinner /> : stats && (
        <>
          <div className="stats">
            <div className="card stat accent">
              <div className="stat-top">
                <span>Total billed</span>
                <div className="stat-ico"><Icon name="trendUp" size={17} /></div>
              </div>
              <div>
                <b>{moneyCompact(stats.billedTotal, cur)}</b>
                <small>
                  <span className="stat-pill blue">{stats.liveCount} invoices</span>
                  {stats.todayBilled > 0 ? `${moneyCompact(stats.todayBilled, cur)} today` : 'No sales today'}
                </small>
              </div>
            </div>

            <div className="card stat green">
              <div className="stat-top">
                <span>Collected</span>
                <div className="stat-ico"><Icon name="wallet" size={17} /></div>
              </div>
              <div>
                <b>{moneyCompact(stats.paidTotal, cur)}</b>
                <small>
                  <span className="stat-pill green">{stats.collectionRate}% rate</span>
                  {stats.paidCount} paid
                </small>
              </div>
            </div>

            <div className="card stat amber">
              <div className="stat-top">
                <span>Awaiting payment</span>
                <div className="stat-ico"><Icon name="clock" size={17} /></div>
              </div>
              <div>
                <b>{moneyCompact(stats.dueTotal, cur)}</b>
                <small>
                  <span className={'stat-pill ' + (stats.issuedCount > 0 ? 'amber' : 'gray')}>{stats.issuedCount} pending</span>
                  Unpaid issued bills
                </small>
              </div>
            </div>

            <div className="card stat blue">
              <div className="stat-top">
                <span>Customers</span>
                <div className="stat-ico"><Icon name="customers" size={17} /></div>
              </div>
              <div>
                <b>{stats.customerCount}</b>
                <small>
                  <span className={'stat-pill ' + (stats.lowStock.length > 0 ? 'red' : 'gray')}>
                    {stats.lowStock.length > 0 ? `${stats.lowStock.length} low stock` : `${stats.stockCount} items`}
                  </span>
                  Active directory
                </small>
              </div>
            </div>
          </div>

          <div className="dash-grid">
            <div className="card">
              <div className="card-head">
                <div>
                  <h2>Revenue overview</h2>
                  <p>{range === '7d' ? 'Daily billed vs collected over the last 7 days' : 'Monthly billed vs collected over the last 6 months'}</p>
                </div>
                <div className="seg" role="tablist" aria-label="Chart period">
                  <button type="button" className={range === '7d' ? 'on' : ''} onClick={() => setRange('7d')}>7 days</button>
                  <button type="button" className={range === '6m' ? 'on' : ''} onClick={() => setRange('6m')}>6 months</button>
                </div>
              </div>
              <div className="card-body">
                <RevenueChart invoices={data.invoices} cur={cur} range={range} />
              </div>
            </div>

            <div className="card">
              <div className="card-head">
                <div>
                  <h2>Invoice status</h2>
                  <p>Breakdown of all {data.invoices.length} invoices</p>
                </div>
              </div>
              <div className="card-body">
                <div className="donut-wrap">
                  <Donut
                    centerValue={data.invoices.length}
                    centerLabel="total"
                    segments={[
                      { label: 'Paid', value: stats.paidCount, color: '#10b981' },
                      { label: 'Issued', value: stats.issuedCount, color: '#0284c7' },
                      { label: 'Cancelled', value: stats.cancelledCount, color: '#cbd5e1' },
                    ]}
                  />
                  <div className="breakdown-list">
                    <div className="breakdown-item">
                      <span className="lbl"><span className="dot" style={{ background: '#10b981' }} />Paid</span>
                      <span className="val">{stats.paidCount}<span className="sub">{moneyCompact(stats.paidTotal, cur)}</span></span>
                    </div>
                    <div className="breakdown-item">
                      <span className="lbl"><span className="dot" style={{ background: '#0284c7' }} />Issued</span>
                      <span className="val">{stats.issuedCount}<span className="sub">{moneyCompact(stats.dueTotal, cur)}</span></span>
                    </div>
                    <div className="breakdown-item">
                      <span className="lbl"><span className="dot" style={{ background: '#cbd5e1' }} />Cancelled</span>
                      <span className="val">{stats.cancelledCount}</span>
                    </div>
                  </div>
                </div>

                {stats.hasPaymentMethods ? (
                  <div className="method-list">
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Payment methods</div>
                    {stats.methods.map(([method, amount]) => {
                      const pct = stats.billedTotal > 0 ? Math.round((amount / stats.billedTotal) * 100) : 0
                      return (
                        <div className="method-row" key={method}>
                          <div className="method-row-top">
                            <span>{method} ({pct}%)</span>
                            <b>{moneyCompact(amount, cur)}</b>
                          </div>
                          <div className="progress-track">
                            <div className="progress-fill" style={{ width: `${Math.max(4, pct)}%` }} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : stats.liveCount > 0 && (
                  <div className="method-list">
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Collection progress</div>
                    <div className="method-row">
                      <div className="method-row-top">
                        <span>Collected ({stats.collectionRate}%)</span>
                        <b>{moneyCompact(stats.paidTotal, cur)}</b>
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill green" style={{ width: `${Math.max(stats.paidTotal > 0 ? 4 : 0, stats.collectionRate)}%` }} />
                      </div>
                    </div>
                    <div className="method-row">
                      <div className="method-row-top">
                        <span>Pending ({100 - stats.collectionRate}%)</span>
                        <b>{moneyCompact(stats.dueTotal, cur)}</b>
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill amber" style={{ width: `${Math.max(stats.dueTotal > 0 ? 4 : 0, 100 - stats.collectionRate)}%` }} />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="dash-grid bottom">
            <div className="card">
              <div className="card-head">
                <div>
                  <h2>Recent invoices</h2>
                  <p>Latest billing activity</p>
                </div>
                <Link to="/invoices" className="btn sm ghost">
                  View all <Icon name="arrowRight" size={14} />
                </Link>
              </div>
              {!stats.recentInvoices.length ? (
                <Empty
                  icon="invoices"
                  title="No invoices yet"
                  hint="Create your first invoice to track sales here."
                  action={<Link to="/invoices?new=1" className="btn primary sm">+ New invoice</Link>}
                />
              ) : (
                <div className="tablewrap">
                  <table className="rtable">
                    <thead>
                      <tr><th>Invoice</th><th>Customer</th><th>Status</th><th className="r">Total</th></tr>
                    </thead>
                    <tbody>
                      {stats.recentInvoices.map((inv) => (
                        <tr key={inv.id} className="click" onClick={() => navigate(`/invoices?view=${inv.id}`)}>
                          <td data-label="Invoice">
                            <div className="strong nowrap">{inv.invoice_number}</div>
                            <div className="muted" style={{ fontSize: 12 }}>{relativeDate(inv.created_at)}</div>
                          </td>
                          <td data-label="Customer">
                            <div className="cell-person">
                              <Avatar name={inv.customer_name} size={30} />
                              <div className="meta">
                                <b>{inv.customer_name || 'Walk-in'}</b>
                                <small>{inv.customer_phone}</small>
                              </div>
                            </div>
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

            <div className="card">
              <div className="card-head">
                <div>
                  <h2>Low stock alerts</h2>
                  <p>Items running low or out of stock</p>
                </div>
                <Link to="/stock" className="btn sm ghost">
                  Manage <Icon name="arrowRight" size={14} />
                </Link>
              </div>
              {!stats.lowStock.length ? (
                <Empty
                  icon="checkCircle"
                  title="Inventory looks healthy"
                  hint={stats.stockCount > 0 ? 'All tracked items are above their alert threshold.' : 'Add products in Stock to monitor levels.'}
                />
              ) : (
                <div className="watch-list">
                  {stats.lowStock.slice(0, 6).map((item) => {
                    const out = num(item.quantity) <= 0
                    const threshold = Math.max(1, num(item.low_stock_threshold))
                    const pct = out ? 0 : Math.min(100, Math.round((num(item.quantity) / threshold) * 100))
                    return (
                      <div className="watch-item" key={item.id}>
                        <div className="watch-main">
                          <b>{item.name}</b>
                          <small>{item.sku ? `SKU: ${item.sku} · ` : ''}Alert at {qty(item.low_stock_threshold)} {item.unit}</small>
                          <div className="progress-track" style={{ marginTop: 7, maxWidth: 180 }}>
                            <div className={'progress-fill ' + (out ? 'red' : 'amber')} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                        <div className="watch-right">
                          <Badge kind={out ? 'red' : 'amber'} dot>{out ? 'Out of stock' : 'Low stock'}</Badge>
                          <span className="mono muted" style={{ fontSize: 12 }}>{qty(item.quantity)} {item.unit} left</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </>
  )
}
