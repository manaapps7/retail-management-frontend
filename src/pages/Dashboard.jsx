import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { money, moneyCompact, num, qty, relativeDate, useLoad } from '../util.js'
import { Avatar, Badge, DashboardSkeleton, Empty, ErrorNote, Icon, Modal, statusKind } from '../ui.jsx'
import { AdjustForm } from './Stock.jsx'

const PERIODS = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'last_week', label: 'Last Week' },
  { id: 'last_month', label: 'Last Month' },
  { id: 'total', label: 'Total' },
]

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

function formatAxisNum(val) {
  const n = num(val)
  if (n <= 0) return '0'
  if (n >= 1e7) return `${(n / 1e7).toFixed(1).replace(/\.0$/, '')}Cr`
  if (n >= 1e5) return `${(n / 1e5).toFixed(1).replace(/\.0$/, '')}L`
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '')}k`
  return String(Math.round(n))
}

function buildSmoothPath(pts) {
  if (!pts.length) return ''
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`
  let d = `M ${pts[0].x} ${pts[0].y}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i === 0 ? i : i - 1]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2 < pts.length ? i + 2 : i + 1]
    const cp1x = p1.x + (p2.x - p0.x) / 6
    const cp1y = p1.y + (p2.y - p0.y) / 6
    const cp2x = p2.x - (p3.x - p1.x) / 6
    const cp2y = p2.y - (p3.y - p1.y) / 6
    d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`
  }
  return d
}

function SmoothAreaChart({ buckets, cur }) {
  const [hoverIdx, setHoverIdx] = useState(null)
  const list = buckets || []

  const chart = useMemo(() => {
    const W = 720
    const H = 232
    const padL = 46
    const padR = 16
    const padT = 18
    const padB = 30
    const innerW = W - padL - padR
    const innerH = H - padT - padB

    const rawMax = Math.max(0, ...list.map((b) => Math.max(num(b.billed), num(b.paid))))
    const step = rawMax <= 0 ? 1000 : Math.pow(10, Math.floor(Math.log10(rawMax))) / 2
    const niceMax = rawMax <= 0 ? 3000 : Math.ceil((rawMax * 1.15) / step) * step
    const ticks = [0, niceMax / 3, (niceMax * 2) / 3, niceMax]

    const toPts = (key) =>
      list.map((b, i) => {
        const val = num(b[key])
        const x = list.length === 1 ? padL + innerW / 2 : padL + (i / (list.length - 1)) * innerW
        const y = padT + innerH - (val / niceMax) * innerH
        return { x, y, val, item: b }
      })

    const billedPts = toPts('billed')
    const paidPts = toPts('paid')
    const baselineY = padT + innerH

    // Clamp control point overshoot softly so curve stays above baseline
    const linePaid = buildSmoothPath(paidPts)
    const lineBilled = buildSmoothPath(billedPts)
    const areaPaid = paidPts.length
      ? `${linePaid} L ${paidPts[paidPts.length - 1].x} ${baselineY} L ${paidPts[0].x} ${baselineY} Z`
      : ''
    const areaBilled = billedPts.length
      ? `${lineBilled} L ${billedPts[billedPts.length - 1].x} ${baselineY} L ${billedPts[0].x} ${baselineY} Z`
      : ''

    // Show clean spaced X labels (~6 labels max for 30-day charts)
    const maxLabels = 7
    const labelStep = list.length <= maxLabels ? 1 : Math.ceil((list.length - 1) / (maxLabels - 1))
    const labelIdxSet = new Set()
    for (let i = 0; i < list.length; i += labelStep) labelIdxSet.add(i)
    labelIdxSet.add(list.length - 1)

    return { W, H, padL, padR, padT, innerW, innerH, baselineY, ticks, billedPts, paidPts, linePaid, lineBilled, areaPaid, areaBilled, niceMax, labelIdxSet }
  }, [list])

  const hasAny = list.some((b) => num(b.billed) > 0 || num(b.paid) > 0)
  const hasDiff = list.some((b) => Math.abs(num(b.billed) - num(b.paid)) > 0.01)

  if (!hasAny) {
    return (
      <Empty
        icon="trendUp"
        title="No sales data in this period"
        hint="Try switching the period dropdown or create a new invoice to see the sales trend."
      />
    )
  }

  const active = hoverIdx !== null ? chart.billedPts[hoverIdx] : null
  const activePaid = hoverIdx !== null ? chart.paidPts[hoverIdx] : null
  const tipLeftPct = active ? Math.min(82, Math.max(18, (active.x / chart.W) * 100)) : 50

  return (
    <div className="area-chart-wrap" onMouseLeave={() => setHoverIdx(null)}>
      <div className="chart-legend" style={{ marginBottom: 6 }}>
        <span><i style={{ background: '#93c5fd' }} />Billed</span>
        <span><i style={{ background: '#0284c7' }} />Collected</span>
      </div>

      <div className="area-chart-stage">
        <svg viewBox={`0 0 ${chart.W} ${chart.H}`} className="area-svg" role="img" aria-label="Revenue trend chart">
          <defs>
            <linearGradient id="dashPaidGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0284c7" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#0284c7" stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id="dashBilledGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#93c5fd" stopOpacity="0.01" />
            </linearGradient>
            <clipPath id="dashPlotClip">
              <rect x={chart.padL - 2} y={chart.padT - 8} width={chart.innerW + 4} height={chart.innerH + 10} />
            </clipPath>
          </defs>

          {/* Horizontal dashed gridlines & Y ticks */}
          {chart.ticks.map((t, idx) => {
            const y = chart.padT + chart.innerH - (t / chart.niceMax) * chart.innerH
            return (
              <g key={idx}>
                <line
                  x1={chart.padL}
                  y1={y}
                  x2={chart.W - chart.padR}
                  y2={y}
                  stroke={idx === 0 ? 'var(--border)' : 'var(--border-soft)'}
                  strokeDasharray={idx === 0 ? undefined : '4 4'}
                  strokeWidth="1"
                />
                <text
                  x={chart.padL - 10}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="var(--muted)"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {t > 0 ? formatAxisNum(t) : '0'}
                </text>
              </g>
            )
          })}

          {/* Curves */}
          <g clipPath="url(#dashPlotClip)">
            {hasDiff && (
              <>
                <path d={chart.areaBilled} fill="url(#dashBilledGrad)" />
                <path
                  d={chart.lineBilled}
                  fill="none"
                  stroke="#93c5fd"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                  strokeLinecap="round"
                />
              </>
            )}
            <path d={chart.areaPaid} fill="url(#dashPaidGrad)" />
            <path
              d={chart.linePaid}
              fill="none"
              stroke="#0284c7"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </g>

          {/* Active hover crosshair & point */}
          {active && activePaid && (
            <g>
              <line
                x1={active.x}
                y1={chart.padT}
                x2={active.x}
                y2={chart.baselineY}
                stroke="#0284c7"
                strokeOpacity="0.45"
                strokeDasharray="4 4"
                strokeWidth="1.2"
              />
              {hasDiff && (
                <circle cx={active.x} cy={active.y} r="4.5" fill="var(--surface)" stroke="#60a5fa" strokeWidth="2.5" />
              )}
              <circle cx={activePaid.x} cy={activePaid.y} r="5.5" fill="#0284c7" stroke="var(--surface)" strokeWidth="2.5" />
            </g>
          )}

          {/* X-axis labels */}
          {chart.billedPts.map((p, i) =>
            chart.labelIdxSet.has(i) ? (
              <text
                key={p.item.key}
                x={p.x}
                y={chart.H - 8}
                textAnchor={i === 0 ? 'start' : i === chart.billedPts.length - 1 ? 'end' : 'middle'}
                fontSize="11"
                fill="var(--muted)"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                {p.item.label}
              </text>
            ) : null,
          )}

          {/* Invisible hit columns for smooth hover */}
          {chart.billedPts.map((p, i) => {
            const sliceW = chart.billedPts.length === 1 ? chart.innerW : chart.innerW / (chart.billedPts.length - 1)
            return (
              <rect
                key={`hit-${p.item.key}`}
                x={Math.max(chart.padL, p.x - sliceW / 2)}
                y={chart.padT}
                width={sliceW}
                height={chart.innerH}
                fill="transparent"
                style={{ cursor: 'crosshair' }}
                onMouseEnter={() => setHoverIdx(i)}
              />
            )
          })}
        </svg>

        {active && activePaid && (
          <div className="area-tip" style={{ left: `${tipLeftPct}%` }}>
            <div className="area-tip-date">{active.item.title}</div>
            <div className="area-tip-sales">Sales: {money(active.val, cur)}</div>
            <div className="area-tip-meta">
              <i />
              <span>
                {active.item.count} {active.item.count === 1 ? 'invoice' : 'invoices'}
                {' · '}
                {active.val > 0 && activePaid.val >= active.val
                  ? 'All Paid'
                  : `Paid ${moneyCompact(activePaid.val, cur)}`}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function Donut({ segments, size = 118, stroke = 14, centerLabel, centerValue }) {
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
          <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text)', lineHeight: 1.05, fontFamily: 'Outfit, sans-serif' }}>{centerValue}</div>
          <div style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 600 }}>{centerLabel}</div>
        </div>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { me } = useAuth()
  const navigate = useNavigate()
  const cur = me.business.currency
  const [period, setPeriod] = useState('today')
  const [restockItem, setRestockItem] = useState(null)
  const tz = getTz()

  const { data, loading, error, reload } = useLoad(
    () => api.dashboard({ range: '7d', period, tz }),
    [period, tz],
  )

  const activePeriod = PERIODS.find((p) => p.id === period) || PERIODS[0]
  const periodLabel = data?.period_label || activePeriod.label
  const k = data?.kpis
  const methods = data?.payment_methods || []
  const recentInvoices = data?.recent_invoices || []
  const lowStock = data?.low_stock_items || []

  const billedTotal = num(k?.billed_total)
  const paidTotal = num(k?.paid_total)
  const dueTotal = num(k?.due_total)
  const collectionRate = num(k?.collection_rate)
  const stockValue = num(k?.stock_value)
  const stockSoldValue = num(k?.stock_sold_value)
  const stockSoldQty = num(k?.stock_sold_qty)
  const stockAddedValue = num(k?.stock_added_value)
  const stockAddedQty = num(k?.stock_added_qty)
  const newCustomers = num(k?.new_customers_count)
  const repeatCustomers = num(k?.repeat_customers_count)
  const outCount = num(k?.out_of_stock_count)
  const lowCount = num(k?.low_stock_count)
  const alertCount = num(k?.stock_alert_count)

  const todayLabel = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const displayName = me.business.owner_name || me.business.name

  return (
    <>
      <div className="pagehead">
        <div>
          <h1>{greeting()}, <span className="text-gradient">{displayName}</span></h1>
          <p>
            {todayLabel} · Showing data for <b>{activePeriod.label}</b>
            {periodLabel && periodLabel !== activePeriod.label ? ` (${periodLabel})` : ''}
            {' · '}
            {me.business.name}
          </p>
        </div>
        <div className="row">
          <div className="dash-select-pill">
            <Icon name="calendar" size={14} className="dash-sel-ico" />
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              aria-label="Dashboard period"
            >
              {PERIODS.map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
            <Icon name="chevronDown" size={14} className="dash-sel-chev" />
          </div>
          <button type="button" className="btn" onClick={reload} title="Refresh dashboard" disabled={loading}>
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
        <div className={loading ? 'dash-refreshing' : undefined}>
          {/* 4 Grouped Rich KPI Cards */}
          <div className="dash-kpis">
            {/* 1. Billing & Payments */}
            <div className="card dkpi" onClick={() => navigate('/invoices')}>
              <div className="dkpi-top">
                <div className="dkpi-label-col">
                  <span className="dkpi-title">Billing &amp; Payments</span>
                  <div className="dkpi-val-row">
                    <b>{moneyCompact(billedTotal, cur)}</b>
                    <small>Total Billed</small>
                  </div>
                </div>
                <div className="dkpi-ico blue"><Icon name="invoices" size={18} /></div>
              </div>
              <div className="dkpi-bar">
                <div className="dkpi-bar-fill" style={{ width: `${Math.min(100, collectionRate)}%` }} />
              </div>
              <div className="dkpi-split">
                <div>
                  <span>Collected</span>
                  <strong className="t-green mono">{moneyCompact(paidTotal, cur)}</strong>
                </div>
                <div>
                  <span>Awaiting</span>
                  <strong className="t-amber mono">{moneyCompact(dueTotal, cur)}</strong>
                </div>
              </div>
            </div>

            {/* 2. Stock Summary */}
            <div className="card dkpi" onClick={() => navigate('/stock')}>
              <div className="dkpi-top">
                <div className="dkpi-label-col">
                  <span className="dkpi-title">Stock Summary</span>
                  <div className="dkpi-val-row">
                    <b>{moneyCompact(stockValue, cur)}</b>
                    <small>Present Stock Value</small>
                  </div>
                </div>
                <div className="dkpi-ico teal"><Icon name="stock" size={18} /></div>
              </div>
              <div className="dkpi-divider" />
              <div className="dkpi-split">
                <div>
                  <span>Sold</span>
                  <strong className="mono">{moneyCompact(stockSoldValue, cur)} <em className="muted">({qty(stockSoldQty)})</em></strong>
                </div>
                <div>
                  <span>New Entries</span>
                  <strong className="t-blue mono">+{moneyCompact(stockAddedValue, cur)} <em>({qty(stockAddedQty)})</em></strong>
                </div>
              </div>
            </div>

            {/* 3. Customers */}
            <div className="card dkpi" onClick={() => navigate('/customers')}>
              <div className="dkpi-top">
                <div className="dkpi-label-col">
                  <span className="dkpi-title">Customers</span>
                  <div className="dkpi-val-row">
                    <b>{k.customer_count}</b>
                    <small>Total Customers</small>
                  </div>
                </div>
                <div className="dkpi-ico violet"><Icon name="customers" size={18} /></div>
              </div>
              <div className="dkpi-divider" />
              <div className="dkpi-split">
                <div>
                  <span>New Added</span>
                  <span className="dkpi-chip green">+{newCustomers}</span>
                </div>
                <div>
                  <span>Repeat</span>
                  <strong className="mono">{repeatCustomers}</strong>
                </div>
              </div>
            </div>

            {/* 4. Low Stock Alerts */}
            <div className="card dkpi" onClick={() => navigate('/stock')}>
              <div className="dkpi-top">
                <div className="dkpi-label-col">
                  <span className="dkpi-title">Low Stock Alerts</span>
                  <div className="dkpi-val-row">
                    <b>{alertCount} {alertCount === 1 ? 'Item' : 'Items'}</b>
                    <small>Needs Attention</small>
                  </div>
                </div>
                <div className="dkpi-ico amber"><Icon name="alert" size={18} /></div>
              </div>
              <div className="dkpi-divider" />
              <div className="dkpi-split">
                <div>
                  <span>Out of Stock</span>
                  <span className="dkpi-chip red">{outCount}</span>
                </div>
                <div>
                  <span>Low Stock</span>
                  <span className="dkpi-chip amber">{lowCount}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Middle Row: Smooth Area Revenue Chart + Invoice Status Donut */}
          <div className="dash-grid">
            <div className="card">
              <div className="card-head">
                <div>
                  <h2>Revenue overview</h2>
                  <p>Sales trend for {periodLabel}</p>
                </div>
                <span className={'stat-pill ' + (collectionRate >= 80 ? 'green' : collectionRate > 0 ? 'blue' : 'gray')}>
                  {collectionRate}% Collected
                </span>
              </div>
              <div className="card-body">
                <SmoothAreaChart buckets={data.chart} cur={cur} />
              </div>
            </div>

            <div className="card">
              <div className="card-head">
                <div>
                  <h2>Invoice status</h2>
                  <p>Breakdown for {activePeriod.label} ({k.total_invoices} bills)</p>
                </div>
              </div>
              <div className="card-body">
                <div className="donut-wrap">
                  <Donut
                    centerValue={k.total_invoices}
                    centerLabel="Total"
                    segments={[
                      { label: 'Paid', value: k.paid_count, color: '#10b981' },
                      { label: 'Unpaid', value: k.issued_count, color: '#ef4444' },
                      { label: 'Cancelled', value: k.cancelled_count, color: '#cbd5e1' },
                    ]}
                  />
                  <div className="breakdown-list">
                    <div className="breakdown-item">
                      <span className="lbl"><span className="dot" style={{ background: '#10b981' }} />Paid</span>
                      <span className="val">{k.paid_count}<span className="sub">{moneyCompact(paidTotal, cur)}</span></span>
                    </div>
                    <div className="breakdown-item">
                      <span className="lbl"><span className="dot" style={{ background: '#ef4444' }} />Unpaid</span>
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
                    <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.07em', fontFamily: 'Outfit, sans-serif' }}>Payment methods</div>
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
                    <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.07em', fontFamily: 'Outfit, sans-serif' }}>Collection progress</div>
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

          {/* Bottom Row: Recent Invoices + Low Stock Alerts */}
          <div className="dash-grid bottom">
            <div className="card" style={{ overflow: 'hidden' }}>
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
                                <small className="mono">{inv.customer_phone}</small>
                              </div>
                            </div>
                          </td>
                          <td data-label="Status">
                            <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                              <Badge kind={statusKind[inv.status]} dot>{inv.status}</Badge>
                              {inv.payment_method && <span className="pm-pill" style={{ marginTop: 0 }}>{inv.payment_method}</span>}
                            </div>
                          </td>
                          <td data-label="Total" className="r nowrap mono strong">
                            {money(inv.total, cur)}
                          </td>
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
                    return (
                      <div className="watch-item" key={item.id}>
                        <div className="watch-main" style={{ cursor: 'pointer' }} onClick={() => navigate(`/stock/${item.id}`)}>
                          <b>{item.name}</b>
                          <small>Qty: {qty(item.quantity)} {item.unit}</small>
                        </div>
                        <div className="watch-right" style={{ gap: 6 }}>
                          <Badge kind={out ? 'red' : 'amber'} dot>{out ? 'Out of stock' : 'Low stock'}</Badge>
                          <button
                            type="button"
                            className="restock-mini-btn"
                            onClick={() => setRestockItem(item)}
                          >
                            + Restock
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {restockItem && (
        <Modal
          title={`Restock: ${restockItem.name}`}
          subtitle="Add stock and log the entry automatically in stock history."
          onClose={() => setRestockItem(null)}
        >
          <AdjustForm
            item={restockItem}
            onClose={() => setRestockItem(null)}
            onDone={() => {
              setRestockItem(null)
              reload()
            }}
          />
        </Modal>
      )}
    </>
  )
}
