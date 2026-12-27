import { useLayoutEffect, useRef, useState } from 'react'
import { amountInWords, dateTime, money, num, pctOff, qty } from './util.js'

export const TEMPLATES = [
  { id: 'modern', label: 'Modern', width: 794, page: 'A4' },
  { id: 'classic', label: 'Classic', width: 794, page: 'A4' },
  { id: 'receipt', label: 'Receipt', width: 320, page: '80mm' },
]

const Stamp = ({ status }) => (status === 'cancelled' ? null : <span className={'stamp ' + status}>{status.toUpperCase()}</span>)
const Watermark = ({ status }) => (status === 'cancelled' ? <div className="watermark">CANCELLED</div> : null)

function bizLines(b) {
  return [
    b.address,
    b.owner_name && `Prop: ${b.owner_name}`,
    b.phone && `Phn: ${b.phone}`,
    b.email && `Email: ${b.email}`,
    b.gstin && `GSTIN: ${b.gstin}`,
  ].filter(Boolean)
}

function itemMrp(it) {
  const m = num(it.mrp ?? it.cost_price)
  return m > 0 ? m : 0
}

function mrpSavings(items) {
  return items.reduce((sum, it) => {
    const m = itemMrp(it)
    const p = num(it.unit_price)
    if (m > p) return sum + (m - p) * num(it.quantity)
    return sum
  }, 0)
}

function discountLabel(inv) {
  const d = num(inv.discount)
  const sub = num(inv.subtotal)
  if (d <= 0 || sub <= 0) return 'Discount'
  const pct = Math.round((d / sub) * 1000) / 10
  return `Discount (${pct}%)`
}

/* ------------------------------ Modern ------------------------------ */
function Modern({ business: b, invoice: inv, cur }) {
  const hasMrp = inv.items.some((it) => itemMrp(it) > 0)
  const saved = mrpSavings(inv.items)

  return (
    <div className="paper paper-a4 t-modern">
      <Watermark status={inv.status} />
      <div className="m-head">
        <div>
          <div className="m-biz">{b.name}</div>
          {b.slogan && <div className="m-slogan">{b.slogan}</div>}
          <div className="m-sub">{bizLines(b).join('\n')}</div>
        </div>
        <div className="m-title">
          <h2>INVOICE</h2>
          <div className="m-no">{inv.invoice_number}</div>
          <div style={{ color: '#6b7280' }}>{dateTime(inv.created_at)}</div>
          <div style={{ marginTop: 10 }}><Stamp status={inv.status} /></div>
        </div>
      </div>

      <div className="m-meta">
        <div>
          <label>Billed to</label>
          <b>{inv.customer?.name}</b>
          {inv.customer?.phone && <div>Phn: {inv.customer.phone}</div>}
          {inv.customer?.email && <div>Email: {inv.customer.email}</div>}
          {inv.customer?.address && <div style={{ color: '#6b7280' }}>{inv.customer.address}</div>}
        </div>
        <div><label>Payment</label><b>{inv.payment_method || '—'}</b></div>
        <div><label>Amount due</label><b>{inv.status === 'paid' ? money(0, cur) : inv.status === 'cancelled' ? '—' : money(inv.total, cur)}</b></div>
      </div>

      <table>
        <thead>
          <tr>
            <th style={{ width: 32 }}>#</th>
            <th>Item</th>
            <th className="r">Qty</th>
            {hasMrp && <th className="r">MRP</th>}
            <th className="r">Rate</th>
            {hasMrp && <th className="r">Disc.</th>}
            <th className="r">Amount</th>
          </tr>
        </thead>
        <tbody>
          {inv.items.map((it, i) => {
            const mrp = itemMrp(it)
            const off = pctOff(mrp, it.unit_price)
            return (
              <tr key={it.id}>
                <td style={{ color: '#9ca3af' }}>{i + 1}</td>
                <td><b>{it.name}</b></td>
                <td className="r mono">{qty(it.quantity)} {it.unit}</td>
                {hasMrp && <td className="r mono" style={{ color: '#64748b' }}>{mrp > 0 ? money(mrp, cur) : '—'}</td>}
                <td className="r mono">{money(it.unit_price, cur)}</td>
                {hasMrp && <td className="r mono" style={{ color: off > 0 ? '#047857' : '#94a3b8' }}>{off > 0 ? `${off}%` : '—'}</td>}
                <td className="r mono"><b>{money(it.line_subtotal, cur)}</b></td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <div className="m-bottom">
        <div className="m-note">
          {inv.notes && <p><b>Notes</b><br />{inv.notes}</p>}
          {cur === 'INR' && <p style={{ marginTop: inv.notes ? 12 : 0 }}><b>Amount in words</b><br />{amountInWords(inv.total)}</p>}
          {saved > 0 && (
            <p style={{ marginTop: 12, color: '#047857', fontWeight: 700 }}>
              You saved {money(saved, cur)} on MRP!
            </p>
          )}
        </div>
        <div className="m-totals">
          <div><span>Subtotal</span><span className="mono">{money(inv.subtotal, cur)}</span></div>
          {num(inv.tax_total) > 0 && <div><span>Tax</span><span className="mono">{money(inv.tax_total, cur)}</span></div>}
          {num(inv.discount) > 0 && <div><span>{discountLabel(inv)}</span><span className="mono">- {money(inv.discount, cur)}</span></div>}
          <div className="grand"><span>Total</span><span className="mono">{money(inv.total, cur)}</span></div>
        </div>
      </div>

      <div className="grow" />
      <div className="m-foot">Thank you for your business!</div>
    </div>
  )
}

/* ------------------------------ Classic ------------------------------ */
function Classic({ business: b, invoice: inv, cur }) {
  const hasMrp = inv.items.some((it) => itemMrp(it) > 0)
  const saved = mrpSavings(inv.items)

  return (
    <div className="paper paper-a4 t-classic">
      <Watermark status={inv.status} />
      <div className="c-title">{b.gstin ? 'TAX INVOICE' : 'INVOICE'}</div>
      <div className="c-box">
        <div className="c-top">
          <div>
            <div className="c-biz">{b.name}</div>
            {b.slogan && <div className="c-slogan">{b.slogan}</div>}
            {bizLines(b).map((l) => <div key={l}>{l}</div>)}
          </div>
          <div>
            <label>Invoice no.</label><b>{inv.invoice_number}</b>
            <div style={{ height: 8 }} />
            <label>Date</label>{dateTime(inv.created_at)}
          </div>
        </div>
        <div className="c-pair">
          <div>
            <label>Bill to</label>
            <b>{inv.customer?.name}</b>
            {inv.customer?.phone && <div>Phn: {inv.customer.phone}</div>}
            {inv.customer?.email && <div>Email: {inv.customer.email}</div>}
            {inv.customer?.address && <div>{inv.customer.address}</div>}
          </div>
          <div>
            <label>Payment</label>{inv.payment_method || '—'}
            <div style={{ height: 8 }} />
            <label>Status</label><span style={{ textTransform: 'capitalize' }}>{inv.status}</span>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th style={{ width: 32 }}>#</th>
              <th>Description</th>
              <th className="r">Qty</th>
              {hasMrp && <th className="r">MRP</th>}
              <th className="r">Rate</th>
              {hasMrp && <th className="r">Disc.</th>}
              <th className="r">Amount</th>
            </tr>
          </thead>
          <tbody>
            {inv.items.map((it, i) => {
              const mrp = itemMrp(it)
              const off = pctOff(mrp, it.unit_price)
              return (
                <tr key={it.id}>
                  <td>{i + 1}</td>
                  <td>{it.name}</td>
                  <td className="r mono">{qty(it.quantity)} {it.unit}</td>
                  {hasMrp && <td className="r mono">{mrp > 0 ? money(mrp, cur) : '—'}</td>}
                  <td className="r mono">{money(it.unit_price, cur)}</td>
                  {hasMrp && <td className="r mono">{off > 0 ? `${off}%` : '—'}</td>}
                  <td className="r mono">{money(it.line_subtotal, cur)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>

        <div className="c-sum">
          <div>
            {cur === 'INR' && <><label>Amount in words</label><div>{amountInWords(inv.total)}</div></>}
            {saved > 0 && <div style={{ marginTop: 8 }}><b>MRP Savings:</b> {money(saved, cur)}</div>}
            {inv.notes && <div style={{ marginTop: 10 }}><label>Notes</label>{inv.notes}</div>}
          </div>
          <div>
            <div className="line2"><span>Subtotal</span><span className="mono">{money(inv.subtotal, cur)}</span></div>
            {num(inv.tax_total) > 0 && <div className="line2"><span>Tax</span><span className="mono">{money(inv.tax_total, cur)}</span></div>}
            {num(inv.discount) > 0 && <div className="line2"><span>{discountLabel(inv)}</span><span className="mono">- {money(inv.discount, cur)}</span></div>}
            <div className="line2 grand"><span>Total</span><span className="mono">{money(inv.total, cur)}</span></div>
          </div>
        </div>
      </div>

      <div className="grow" />
      <div className="c-sign">
        <div>Customer signature</div>
        <div>For {b.name}</div>
      </div>
      <div className="c-fine">This is a computer-generated invoice.</div>
    </div>
  )
}

/* ------------------------------ Receipt ------------------------------ */
function Receipt({ business: b, invoice: inv, cur }) {
  const saved = mrpSavings(inv.items)
  return (
    <div className="paper paper-receipt t-receipt">
      <div className="x-center">
        <div className="x-biz">{b.name}</div>
        {b.slogan && <div className="x-slogan">{b.slogan}</div>}
        {bizLines(b).map((l) => <div key={l}>{l}</div>)}
      </div>
      <div className="x-dash" />
      <div className="x-row"><span>Invoice</span><b>{inv.invoice_number}</b></div>
      <div className="x-row"><span>Date</span><span>{dateTime(inv.created_at)}</span></div>
      <div className="x-row"><span>Customer</span><span>{inv.customer?.name}</span></div>
      {inv.customer?.phone && <div className="x-row"><span>Phn</span><span>{inv.customer.phone}</span></div>}
      {inv.customer?.email && <div className="x-row"><span>Email</span><span>{inv.customer.email}</span></div>}
      <div className="x-dash" />
      {inv.items.map((it) => {
        const mrp = itemMrp(it)
        const off = pctOff(mrp, it.unit_price)
        return (
          <div className="x-item" key={it.id}>
            <div className="n">{it.name}</div>
            {mrp > 0 && (
              <div style={{ fontSize: 11, color: '#555' }}>
                MRP: {money(mrp, cur)}{off > 0 ? ` (${off}% off)` : ''}
              </div>
            )}
            <div className="x-row">
              <span>{qty(it.quantity)} {it.unit} x {money(it.unit_price, cur)}</span>
              <span>{money(it.line_subtotal, cur)}</span>
            </div>
          </div>
        )
      })}
      <div className="x-dash" />
      <div className="x-row"><span>Subtotal</span><span>{money(inv.subtotal, cur)}</span></div>
      {num(inv.tax_total) > 0 && <div className="x-row"><span>Tax</span><span>{money(inv.tax_total, cur)}</span></div>}
      {num(inv.discount) > 0 && <div className="x-row"><span>{discountLabel(inv)}</span><span>- {money(inv.discount, cur)}</span></div>}
      {saved > 0 && <div className="x-row"><span>You saved</span><span>{money(saved, cur)}</span></div>}
      <div className="x-dash" />
      <div className="x-row x-grand"><span>TOTAL</span><span>{money(inv.total, cur)}</span></div>
      <div className="x-row"><span>Paid by</span><span>{inv.payment_method || '—'}</span></div>
      {inv.status !== 'issued' && <div className="x-center" style={{ marginTop: 8, fontWeight: 800, letterSpacing: '0.1em' }}>{inv.status.toUpperCase()}</div>}
      <div className="x-dash" />
      <div className="x-center">Thank you! Visit again.</div>
    </div>
  )
}

export default function InvoiceTemplate({ template, ...props }) {
  if (template === 'classic') return <Classic {...props} />
  if (template === 'receipt') return <Receipt {...props} />
  return <Modern {...props} />
}

/** Scales the fixed-width paper down to fit the available width (never up). */
export function FitPaper({ width, children }) {
  const outer = useRef(null)
  const inner = useRef(null)
  const [scale, setScale] = useState(1)
  const [height, setHeight] = useState(undefined)

  useLayoutEffect(() => {
    const o = outer.current
    const i = inner.current
    const update = () => {
      const s = Math.min(1, o.clientWidth / width)
      setScale(s)
      setHeight(i.offsetHeight * s)
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(o)
    ro.observe(i)
    return () => ro.disconnect()
  }, [width])

  return (
    <div ref={outer} className="fit-outer" style={{ height }}>
      <div ref={inner} className="fit-inner" style={{ width, transform: `scale(${scale})`, transformOrigin: 'top left', marginLeft: scale < 1 ? 0 : 'auto', marginRight: scale < 1 ? 0 : 'auto' }}>
        {children}
      </div>
    </div>
  )
}
