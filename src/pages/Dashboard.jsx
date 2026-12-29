import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { money, moneyCompact, num, qty, relativeDate, useLoad } from '../util.js'
import { Avatar, Badge, DashboardSkeleton, Empty, ErrorNote, Icon, statusKind } from '../ui.jsx'

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

function getTz() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'
  } catch {
    return 'Asia/Kolkata'
  }
}

function Donut({ segments, size = 128, stroke = 16, centerLabel, centerValue }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const total = segments.reduce((a, s) => a + s.value, 0)
  let offset = 0
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="donut-svg" style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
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

function RevenueChart({ buckets, cur, range }) {
  const [hover, setHover] = useState(null)
  const list = buckets || []
  const max = Math.max(1, ...list.map((b) => Math.max(num(b.billed), num(b.paid))))
  const hasAny = list.some((b) => num(b.billed) > 0)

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
        {list.map((b, i) => {
          const billed = num(b.billed)
          const paid = num(b.paid)
          return (
            <div
              key={b.key}
              className="chart-col"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            >
              {hover === i && (
                <div className="chart-tip">
                  <b>{b.title} ({b.count} inv)</b>
                  <span>Billed: {money(billed, cur)}</span>
                  <span>Paid: {money(paid, cur)}</span>
                </div>
              )}
              <div className="chart-pair">
                <div className="chart-bar billed" style={{ height: `${billed > 0 ? Math.max(6, (billed / max) * 100) : 0}%` }} />
                <div className="chart-bar paid" style={{ height: `${paid > 0 ? Math.max(6, (paid / max) * 100) : 0}%` }} />
              </div>
            </div>
          )
        })}
      </div>
      <div className="chart-x">
        {list.map((b) => <span key={b.key}>{b.label}</span>)}
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { me } = useAuth()
  const navigate = useNavigate()
  const cur = me.business.currency
  const [range, setRange] = useState('7d')
  const tz = getTz()

  const { data, loading, error, reload } = useLoad(
    () => api.dashboard({ range, tz }),
    [range, tz],
  )

  const k = data?.kpis
  const methods = data?.payment_methods || []
  const recentInvoices = data?.recent_invoices || []
  const lowStock = data?.low_stock_items || []
  const billedTotal = num(k?.billed_total)
  const paidTotal = num(k?.paid_total)
  const dueTotal = num(k?.due_total)
  const todayBilled = num(k?.today_billed)
  const collectionRate = num(k?.collection_rate)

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

      {loading && !data ? <DashboardSkeleton /> : k && (
        <>
          <div className="stats">
            <div className="card stat accent">
              <div className="stat-top">
                <span>Total billed</span>
                <div className="stat-ico"><Icon name="trendUp" size={17} /></div>
              </div>
              <div>
                <b>{moneyCompact(billedTotal, cur)}</b>
                <small>
                  <span className="stat-pill blue">{k.live_count} invoices</span>
                  {todayBilled > 0 ? `${moneyCompact(todayBilled, cur)} today` : 'No sales today'}
                </small>
              </div>
            </div>

            <div className="card stat green">
              <div className="stat-top">
                <span>Collected</span>
                <div className="stat-ico"><Icon name="wallet" size={17} /></div>
              </div>
              <div>
                <b>{moneyCompact(paidTotal, cur)}</b>
                <small>
                  <span className="stat-pill green">{collectionRate}% rate</span>
                  {k.paid_count} paid
                </small>
              </div>
            </div>

            <div className="card stat amber">
              <div className="stat-top">
                <span>Awaiting payment</span>
                <div className="stat-ico"><Icon name="clock" size={17} /></div>
              </div>
              <div>
                <b>{moneyCompact(dueTotal, cur)}</b>
                <small>
                  <span className={'stat-pill ' + (k.issued_count > 0 ? 'amber' : 'gray')}>{k.issued_count} pending</span>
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
                <b>{k.customer_count}</b>
                <small>
                  <span className={'stat-pill ' + (k.stock_alert_count > 0 ? 'red' : 'gray')}>
                    {k.stock_alert_count > 0 ? `${k.stock_alert_count} low stock` : `${k.stock_count} items`}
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
                <RevenueChart buckets={data.chart} cur={cur} range={range} />
              </div>
            </div>

            <div className="card">
              <div className="card-head">
                <div>
                  <h2>Invoice status</h2>
                  <p>Breakdown of all {k.total_invoices} invoices</p>
                </div>
              </div>
              <div className="card-body">
                <div className="donut-wrap">
                  <Donut
                    centerValue={k.total_invoices}
                    centerLabel="total"
                    segments={[
                      { label: 'Paid', value: k.paid_count, color: '#10b981' },
                      { label: 'Issued', value: k.issued_count, color: '#0284c7' },
                      { label: 'Cancelled', value: k.cancelled_count, color: '#cbd5e1' },
                    ]}
                  />
                  <div className="breakdown-list">
                    <div className="breakdown-item">
                      <span className="lbl"><span className="dot" style={{ background: '#10b981' }} />Paid</span>
                      <span className="val">{k.paid_count}<span className="sub">{moneyCompact(paidTotal, cur)}</span></span>
                    </div>
                    <div className="breakdown-item">
                      <span className="lbl"><span className="dot" style={{ background: '#0284c7' }} />Issued</span>
                      <span className="val">{k.issued_count}<span className="sub">{moneyCompact(dueTotal, cur)}</span></span>
                    </div>
                    <div className="breakdown-item">
                      <span className="lbl"><span className="dot" style={{ background: '#cbd5e1' }} />Cancelled</span>
                      <span className="val">{k.cancelled_count}</span>
                    </div>
                  </div>
                </div>

                {methods.length > 0 ? (
                  <div className="method-list">
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Payment methods</div>
                    {methods.map((m) => {
                      const amt = num(m.total)
                      const pct = billedTotal > 0 ? Math.round((amt / billedTotal) * 100) : 0
                      return (
                        <div className="method-row" key={m.method}>
                          <div className="method-row-top">
                            <span>{m.method} ({pct}%)</span>
                            <b>{moneyCompact(amt, cur)}</b>
                          </div>
                          <div className="progress-track">
                            <div className="progress-fill" style={{ width: `${Math.max(4, pct)}%` }} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : k.live_count > 0 && (
                  <div className="method-list">
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Collection progress</div>
                    <div className="method-row">
                      <div className="method-row-top">
                        <span>Collected ({collectionRate}%)</span>
                        <b>{moneyCompact(paidTotal, cur)}</b>
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill green" style={{ width: `${Math.max(paidTotal > 0 ? 4 : 0, collectionRate)}%` }} />
                      </div>
                    </div>
                    <div className="method-row">
                      <div className="method-row-top">
                        <span>Pending ({100 - collectionRate}%)</span>
                        <b>{moneyCompact(dueTotal, cur)}</b>
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill amber" style={{ width: `${Math.max(dueTotal > 0 ? 4 : 0, 100 - collectionRate)}%` }} />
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
              {!recentInvoices.length ? (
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
                      {recentInvoices.map((inv) => (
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
                            {inv.payment_method && <div className="pm-pill">{inv.payment_method}</div>}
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
              {!lowStock.length ? (
                <Empty
                  icon="checkCircle"
                  title="Inventory looks healthy"
                  hint={k.stock_count > 0 ? 'All tracked items are above their alert threshold.' : 'Add products in Stock to monitor levels.'}
                />
              ) : (
                <div className="watch-list">
                  {lowStock.map((item) => {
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
