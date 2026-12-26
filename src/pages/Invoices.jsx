import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { useSearchParams } from 'react-router-dom'
import { api } from '../api.js'
import InvoiceTemplate, { FitPaper, TEMPLATES } from '../InvoiceTemplate.jsx'
import { useAuth } from '../auth.jsx'
import { clean, currencySymbol, dateTime, money, moneyCompact, num, pctOff, qty, relativeDate, useLoad, whatsappHref } from '../util.js'
import { Avatar, Badge, Empty, ErrorNote, Field, Icon, Modal, PageHead, SearchInput, Spinner, statusKind, useFormValidation, useToast } from '../ui.jsx'

const PAYMENT_METHODS = ['Cash', 'UPI', 'Card', 'Bank transfer', 'Other']
let lineKey = 0
const newLine = () => ({ key: ++lineKey, stock_item_id: '', quantity: '1', unit_price: '' })

/* ------------------------------------------------------------------ */
/* New invoice                                                         */
/* ------------------------------------------------------------------ */
function NewInvoice({ cur, initialPhone = '', initialName = '', onCreated, onClose }) {
  const toast = useToast()
  const { errors, validate, clear } = useFormValidation()
  const { data: stock, loading, error: stockError } = useLoad(() => api.stock({ limit: 200 }), [])
  const [phone, setPhone] = useState(initialPhone)
  const [name, setName] = useState(initialName)
  const [returning, setReturning] = useState(Boolean(initialPhone && initialName))
  const [lines, setLines] = useState([newLine()])
  const [discountMode, setDiscountMode] = useState('percent') // 'percent' | 'amount'
  const [discountInput, setDiscountInput] = useState('')
  const [method, setMethod] = useState('Cash')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const sym = currencySymbol(cur).trim()
  const byId = useMemo(() => Object.fromEntries((stock || []).map((s) => [s.id, s])), [stock])

  async function lookupPhone() {
    if (phone.trim().length < 6) return
    try {
      const c = await api.customerByPhone(phone.trim())
      setName(c.name)
      clear('customer_name')
      setReturning(true)
    } catch {
      setReturning(false)
    }
  }

  const setLine = (key, patch) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)))

  const priced = lines.map((l) => {
    const item = byId[l.stock_item_id]
    if (!item) return { ...l, sub: 0, mrp: 0, lineOff: 0, lineSave: 0 }
    const mrp = num(item.cost_price)
    const price = l.unit_price === '' ? num(item.price) : num(l.unit_price)
    const sub = Math.round(num(l.quantity) * price * 100) / 100
    const lineOff = pctOff(mrp, price)
    const lineSave = mrp > price ? Math.round((mrp - price) * num(l.quantity) * 100) / 100 : 0
    return { ...l, item, mrp, price, sub, lineOff, lineSave }
  })
  const subtotal = priced.reduce((a, l) => a + l.sub, 0)
  const totalMrpSave = priced.reduce((a, l) => a + l.lineSave, 0)

  const rawDisc = Math.max(0, num(discountInput))
  const discountAmount = discountMode === 'percent'
    ? Math.round(subtotal * (rawDisc / 100) * 100) / 100
    : Math.round(rawDisc * 100) / 100
  const discountPctDisplay = discountMode === 'percent'
    ? rawDisc
    : subtotal > 0 ? Math.round((discountAmount / subtotal) * 1000) / 10 : 0
  const total = subtotal - discountAmount

  const switchDiscountMode = (nextMode) => {
    if (nextMode === discountMode) return
    if (discountInput !== '' && subtotal > 0) {
      if (nextMode === 'amount') {
        const amt = Math.round(discountAmount)
        setDiscountInput(amt > 0 ? String(amt) : '')
      } else {
        const pct = Math.round((discountAmount / subtotal) * 100)
        setDiscountInput(pct > 0 ? String(Math.min(100, pct)) : '')
      }
    }
    setDiscountMode(nextMode)
    clear('discount')
  }

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (!validate(e.currentTarget)) return
    const filled = lines.filter((l) => l.stock_item_id)
    if (!filled.length) return setError('Add at least one item.')
    if (discountMode === 'percent' && rawDisc > 100) return setError('Discount percentage cannot exceed 100%.')
    if (total < 0) return setError('Discount cannot exceed the total.')
    setBusy(true)
    try {
      const inv = await api.createInvoice({
        customer_name: name.trim(),
        customer_phone: phone.trim(),
        items: filled.map((l) => ({
          stock_item_id: l.stock_item_id,
          quantity: num(l.quantity),
          ...(l.unit_price !== '' && num(l.unit_price) !== num(byId[l.stock_item_id].price) ? { unit_price: num(l.unit_price) } : {}),
        })),
        discount: discountAmount,
        ...clean({ payment_method: method, notes }),
      })
      toast(`Invoice ${inv.invoice_number} created`)
      onCreated(inv)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <Spinner />

  return (
    <form className="stack" noValidate onSubmit={submit}>
      <ErrorNote message={stockError || error} />
      {!stock?.length && !stockError && (
        <div className="note info">
          <Icon name="stock" size={16} />
          <span>You have no stock items yet. Add some on the Stock page first.</span>
        </div>
      )}

      <div className="grid2">
        <Field label="Customer phone *" error={errors.customer_phone} hint={returning ? 'Returning customer — name auto-filled' : 'Customer is matched by phone number'}>
          <input name="customer_phone" required value={phone} onChange={(e) => { setPhone(e.target.value); setReturning(false); clear('customer_phone') }} onBlur={lookupPhone} placeholder="98765 43210" autoFocus={!initialPhone} />
        </Field>
        <Field label="Customer name *" error={errors.customer_name}>
          <input name="customer_name" required value={name} onChange={(e) => { setName(e.target.value); clear('customer_name') }} placeholder="Customer full name" />
        </Field>
      </div>

      <div>
        <div className="lineheads"><span>Item</span><span>Qty</span><span className="r">MRP</span><span>Price</span><span className="r">Amount</span><span /></div>
        <div className="lines">
          {priced.map((l, idx) => (
            <div className="line" key={l.key}>
              <select
                name={`item_${idx}`}
                className={errors[`item_${idx}`] ? 'is-invalid' : undefined}
                required
                value={l.stock_item_id}
                onChange={(e) => { setLine(l.key, { stock_item_id: e.target.value, unit_price: '' }); clear(`item_${idx}`) }}
                aria-label="Item"
              >
                <option value="">Select item…</option>
                {(stock || []).map((s) => (
                  <option key={s.id} value={s.id} disabled={num(s.quantity) <= 0}>
                    {s.name} ({num(s.quantity) <= 0 ? 'out of stock' : `${qty(s.quantity)} ${s.unit} left`})
                  </option>
                ))}
              </select>
              <input
                name={`qty_${idx}`}
                className={errors[`qty_${idx}`] ? 'is-invalid' : undefined}
                type="number"
                required
                min="1"
                step="1"
                value={l.quantity}
                onChange={(e) => { setLine(l.key, { quantity: e.target.value }); clear(`qty_${idx}`) }}
                aria-label="Quantity"
              />
              <div className="mrp-cell">
                {l.mrp > 0 ? (
                  <>
                    <span className={l.lineOff > 0 ? 'mrp-strike' : ''}>{money(l.mrp, cur)}</span>
                    {l.lineOff > 0 && <small>{l.lineOff}% off</small>}
                  </>
                ) : (
                  <span className="muted">—</span>
                )}
              </div>
              <input
                type="number"
                min="0"
                step="1"
                value={l.unit_price}
                placeholder={l.item ? String(num(l.item.price)) : ''}
                onChange={(e) => setLine(l.key, { unit_price: e.target.value })}
                aria-label="Unit price"
              />
              <div className="amt mono">{money(l.sub, cur)}</div>
              <button type="button" className="icon-btn sm danger" disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} aria-label="Remove line">
                <Icon name="x" size={15} />
              </button>
            </div>
          ))}
        </div>
        {Object.keys(errors).some((k) => k.startsWith('item_') || k.startsWith('qty_')) && (
          <div style={{ marginTop: 8 }}>
            <span className="field-err" role="alert"><Icon name="alert" size={13} /><span>Please select an item and valid quantity for every row.</span></span>
          </div>
        )}
        <button type="button" className="btn sm soft" style={{ marginTop: 12 }} onClick={() => setLines((ls) => [...ls, newLine()])}>
          <Icon name="plus" size={14} strokeWidth={2.4} /> Add item
        </button>
      </div>

      <hr className="hr" style={{ margin: '4px 0' }} />

      <div className="grid2" style={{ alignItems: 'start' }}>
        <div className="stack">
          <Field label="Payment method">
            <select value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="">Not specified</option>
              {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </Field>
          <Field label="Notes"><textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional note shown on invoice…" /></Field>
        </div>
        <div className="stack">
          <div className={'field' + (errors.discount ? ' has-error' : '')}>
            <div className="disc-label-row">
              <span>Discount ({discountMode === 'percent' ? '%' : sym})</span>
              <div className="disc-toggle" role="group" aria-label="Discount mode">
                <button
                  type="button"
                  className={discountMode === 'percent' ? 'on' : ''}
                  onClick={() => switchDiscountMode('percent')}
                >
                  %
                </button>
                <button
                  type="button"
                  className={discountMode === 'amount' ? 'on' : ''}
                  onClick={() => switchDiscountMode('amount')}
                >
                  {sym}
                </button>
              </div>
            </div>
            <input
              name="discount"
              type="number"
              min="0"
              max={discountMode === 'percent' ? '100' : undefined}
              step="1"
              value={discountInput}
              onChange={(e) => { setDiscountInput(e.target.value); clear('discount') }}
              placeholder={discountMode === 'percent' ? 'e.g. 10' : '0'}
            />
            {errors.discount ? (
              <span className="field-err" role="alert"><Icon name="alert" size={13} /><span>{errors.discount}</span></span>
            ) : discountAmount > 0 && subtotal > 0 ? (
              <small style={{ color: 'var(--green)', fontWeight: 600 }}>
                {discountMode === 'percent'
                  ? `Auto discount: ${money(discountAmount, cur)} off subtotal`
                  : `Equivalent to ${discountPctDisplay}% off subtotal`}
              </small>
            ) : (
              <small>Toggle between % and {sym} discount</small>
            )}
          </div>

          <div className="card" style={{ padding: 14, background: 'var(--bg)', boxShadow: 'none' }}>
            <div className="totals" style={{ maxWidth: 'none' }}>
              <div><span className="muted">Subtotal</span><span className="mono">{money(subtotal, cur)}</span></div>
              {discountAmount > 0 && (
                <div>
                  <span className="muted">Discount{discountPctDisplay > 0 ? ` (${discountPctDisplay}%)` : ''}</span>
                  <span className="mono">- {money(discountAmount, cur)}</span>
                </div>
              )}
              {totalMrpSave > 0 && (
                <div style={{ color: 'var(--green)', fontWeight: 600 }}>
                  <span>MRP savings</span>
                  <span className="mono">{money(totalMrpSave, cur)}</span>
                </div>
              )}
              <div className="grand"><span>Total</span><span className="mono">{money(total, cur)}</span></div>
            </div>
          </div>
        </div>
      </div>

      <div className="actions" style={{ paddingTop: 4 }}>
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={busy || !stock?.length}>
          <Icon name="check" size={15} />
          {busy ? 'Creating…' : 'Generate invoice'}
        </button>
      </div>
    </form>
  )
}

function buildWhatsappInvoiceText(b, inv, cur) {
  const sep = '------------------------'
  const lines = [
    `Hello ${inv.customer?.name || 'Customer'},`,
    `Here is your invoice from`,
    '',
    `*${b.name}*`,
  ]
  if (b.slogan) lines.push(`_${b.slogan}_`)
  if (b.address) lines.push(b.address.replace(/\r?\n/g, ', '))
  if (b.owner_name) lines.push(`Prop: ${b.owner_name}`)
  const contact = [b.phone && `Ph: ${b.phone}`, b.email].filter(Boolean).join(' · ')
  if (contact) lines.push(contact)
  if (b.gstin) lines.push(`GSTIN: ${b.gstin}`)

  lines.push(
    '',
    sep,
    `*INVOICE: ${inv.invoice_number}*`,
    `Date: ${dateTime(inv.created_at)}`,
    sep,
    '*ITEMS*',
  )

  ;(inv.items || []).forEach((it, idx) => {
    const mrp = num(it.mrp ?? it.cost_price)
    const price = num(it.unit_price)
    const q = num(it.quantity)
    const off = pctOff(mrp, price)
    const mrpPart = mrp > 0 ? ` - _MRP: ${money(mrp, cur)}${off > 0 ? ` (${off}% off)` : ''}_` : ''
    lines.push(`${idx + 1}. *${it.name}*${mrpPart} - ${qty(q)} ${it.unit} x ${money(price, cur)} = ${money(it.line_subtotal, cur)}`)
  })

  lines.push(sep)
  lines.push(`Subtotal: ${money(inv.subtotal, cur)}`)
  if (num(inv.tax_total) > 0) lines.push(`Tax: ${money(inv.tax_total, cur)}`)
  if (num(inv.discount) > 0) {
    const sub = num(inv.subtotal)
    const pct = sub > 0 ? Math.round((num(inv.discount) / sub) * 1000) / 10 : 0
    lines.push(`Discount${pct > 0 ? ` (${pct}%)` : ''}: - ${money(inv.discount, cur)}`)
  }
  lines.push(`*TOTAL: ${money(inv.total, cur)}*`)

  if (inv.notes) lines.push(sep, `Note: ${inv.notes}`)
  lines.push(sep, 'Thank you for your business!')
  return lines.join('\n')
}

/* ------------------------------------------------------------------ */
/* Invoice detail: template preview, print, actions                    */
/* ------------------------------------------------------------------ */
const loadTemplate = () => { try { return localStorage.getItem('rms_template') || 'modern' } catch { return 'modern' } }

function Detail({ id, cur, onChanged, onClose }) {
  const toast = useToast()
  const { me } = useAuth()
  const { data: inv, loading, error, reload } = useLoad(() => api.invoice(id), [id])
  const { data: stock } = useLoad(() => api.stock({ limit: 200 }), [])
  const [busy, setBusy] = useState('')
  const [tpl, setTpl] = useState(loadTemplate)
  const [receiptH, setReceiptH] = useState(200)
  const pdfRef = useRef(null)
  const tplInfo = TEMPLATES.find((t) => t.id === tpl) || TEMPLATES[0]

  const enrichedInv = useMemo(() => {
    if (!inv) return null
    const byId = {}
    const byName = {}
    for (const s of stock || []) {
      byId[s.id] = s
      if (s.name) byName[s.name.trim().toLowerCase()] = s
    }
    return {
      ...inv,
      items: (inv.items || []).map((it) => {
        const direct = num(it.mrp ?? it.cost_price)
        if (direct > 0) return { ...it, mrp: direct }
        const matched = (it.stock_item_id && byId[it.stock_item_id]) || byName[String(it.name || '').trim().toLowerCase()]
        const fallback = num(matched?.cost_price)
        return fallback > 0 ? { ...it, mrp: fallback } : it
      }),
    }
  }, [inv, stock])

  const pickTemplate = (t) => { setTpl(t); try { localStorage.setItem('rms_template', t) } catch { /* ignore */ } }

  async function act(name, fn, okMsg) {
    setBusy(name)
    try {
      await fn()
      if (okMsg) toast(okMsg)
      await reload()
      onChanged()
    } catch (e) {
      toast(e.message, 'err')
    } finally {
      setBusy('')
    }
  }

  async function downloadPdf() {
    setBusy('pdf')
    try {
      const node = pdfRef.current
      if (!node) throw new Error('Invoice template not ready. Please try again.')
      if (document.fonts?.ready) await document.fonts.ready
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ])
      const canvas = await html2canvas(node, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        width: 794,
        windowWidth: 794,
        logging: false,
      })
      const imgData = canvas.toDataURL('image/png')
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
      const pdfW = 210
      const pdfH = 297
      const imgH = (canvas.height * pdfW) / canvas.width
      let remaining = imgH
      let offsetY = 0

      pdf.addImage(imgData, 'PNG', 0, offsetY, pdfW, imgH, undefined, 'FAST')
      remaining -= pdfH
      while (remaining > 1) {
        offsetY -= pdfH
        pdf.addPage()
        pdf.addImage(imgData, 'PNG', 0, offsetY, pdfW, imgH, undefined, 'FAST')
        remaining -= pdfH
      }
      pdf.save(`${inv.invoice_number}.pdf`)
      toast('PDF downloaded')
    } catch (e) {
      toast(e.message || 'Could not generate PDF', 'err')
    } finally {
      setBusy('')
    }
  }

  function print() {
    if (tpl === 'receipt') {
      const el = document.querySelector('.pv-stage .paper')
      if (el) flushSync(() => setReceiptH(Math.ceil((el.offsetHeight * 25.4) / 96) + 6))
    }
    const prev = document.title
    document.title = inv.invoice_number
    window.print()
    setTimeout(() => { document.title = prev }, 500)
  }

  if (loading && !inv) return <Spinner />
  if (error) return <ErrorNote message={error} onRetry={reload} />

  const cancelled = inv.status === 'cancelled'
  const fullInv = enrichedInv || inv
  const props = { business: me.business, invoice: fullInv, cur }
  const waText = buildWhatsappInvoiceText(me.business, fullInv, cur)
  const waHref = whatsappHref(inv.customer?.phone, waText)

  return (
    <>
      <div className="pv-top">
        <div className="row">
          <Badge kind={statusKind[inv.status]} dot>{inv.status}</Badge>
        </div>
        <div className="seg" role="tablist" aria-label="Invoice template">
          {TEMPLATES.map((t) => (
            <button key={t.id} type="button" className={tpl === t.id ? 'on' : ''} onClick={() => pickTemplate(t.id)}>{t.label}</button>
          ))}
        </div>
      </div>

      <div className="pv-top">
        <div className="row">
          <button className="btn primary sm" disabled={!!busy} onClick={print}>
            <Icon name="printer" size={15} /> Print
          </button>
          <button className="btn soft sm" disabled={!!busy} onClick={downloadPdf}>
            <Icon name="download" size={15} /> {busy === 'pdf' ? 'Preparing…' : 'Download PDF'}
          </button>
          {waHref && !cancelled && (
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              className="btn whatsapp sm"
              onClick={() => toast('WhatsApp opened with full invoice details')}
            >
              <Icon name="message" size={15} /> Send in WhatsApp
            </a>
          )}
          {inv.status === 'issued' && (
            <button className="btn sm" disabled={!!busy} onClick={() => act('paid', () => api.updateInvoice(id, { status: 'paid' }), 'Marked as paid')}>
              <Icon name="checkCircle" size={15} /> Mark paid
            </button>
          )}
        </div>
        <div className="row">
          {!cancelled && (
            <button className="btn sm danger" disabled={!!busy} onClick={() => window.confirm('Cancel this invoice? Stock will be restored.') && act('cancel', () => api.cancelInvoice(id), 'Invoice cancelled, stock restored')}>
              Cancel invoice
            </button>
          )}
          {cancelled && (
            <button className="btn sm danger" disabled={!!busy} onClick={async () => {
              if (!window.confirm('Permanently delete this invoice?')) return
              setBusy('del')
              try { await api.deleteInvoice(id); toast('Invoice deleted'); onChanged(); onClose() } catch (e) { toast(e.message, 'err'); setBusy('') }
            }}>
              <Icon name="trash" size={14} /> Delete
            </button>
          )}
        </div>
      </div>

      <div className="pv-stage">
        <FitPaper width={tplInfo.width}>
          <InvoiceTemplate template={tpl} {...props} />
        </FitPaper>
      </div>

      {createPortal(
        <div className="print-root">
          <style>{`@media print { @page { size: ${tpl === 'receipt' ? `80mm ${receiptH}mm` : 'A4'}; margin: 0; } }`}</style>
          <InvoiceTemplate template={tpl} {...props} />
        </div>,
        document.body,
      )}

      {/* Unscaled off-screen Modern A4 copy captured by Download PDF */}
      {createPortal(
        <div className="pdf-capture-root" aria-hidden="true">
          <div ref={pdfRef} className="pdf-capture-inner">
            <InvoiceTemplate template="modern" {...props} />
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* List                                                                */
/* ------------------------------------------------------------------ */
export default function Invoices() {
  const { me } = useAuth()
  const cur = me.business.currency
  const [searchParams, setSearchParams] = useSearchParams()
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const { data, loading, error, reload } = useLoad(() => api.invoices({ limit: 200 }), [])
  const [modal, setModal] = useState(null) // {type:'new', phone?, name?} | {type:'view', id}

  useEffect(() => {
    const isNew = searchParams.get('new')
    const viewId = searchParams.get('view')
    if (isNew) {
      setModal({ type: 'new', phone: searchParams.get('phone') || '', name: searchParams.get('name') || '' })
      setSearchParams({}, { replace: true })
    } else if (viewId) {
      setModal({ type: 'view', id: viewId })
      setSearchParams({}, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const stats = useMemo(() => {
    const all = data || []
    const live = all.filter((i) => i.status !== 'cancelled')
    const paidList = live.filter((i) => i.status === 'paid')
    const dueList = live.filter((i) => i.status === 'issued')
    const sum = (a) => a.reduce((t, i) => t + num(i.total), 0)
    return {
      total: all.length,
      billed: sum(live),
      paid: sum(paidList),
      due: sum(dueList),
      count: live.length,
      paidCount: paidList.length,
      dueCount: dueList.length,
      cancelledCount: all.length - live.length,
    }
  }, [data])

  const rows = useMemo(() => {
    const n = q.trim().toLowerCase()
    return (data || []).filter((i) => (!status || i.status === status) &&
      (!n || i.invoice_number.toLowerCase().includes(n) || (i.customer_name || '').toLowerCase().includes(n) || (i.customer_phone || '').includes(n)))
  }, [data, status, q])

  return (
    <>
      <PageHead title="Invoices" sub="Bill customers, print receipts, and download PDFs.">
        <button className="btn primary" onClick={() => setModal({ type: 'new' })}>
          <Icon name="plus" size={16} strokeWidth={2.4} />
          New invoice
        </button>
      </PageHead>

      {data && (
        <div className="stats">
          <div className="card stat accent">
            <div className="stat-top"><span>Total billed</span><div className="stat-ico"><Icon name="invoices" size={17} /></div></div>
            <div><b>{moneyCompact(stats.billed, cur)}</b><small>{stats.count} live invoices</small></div>
          </div>
          <div className="card stat green">
            <div className="stat-top"><span>Paid</span><div className="stat-ico"><Icon name="checkCircle" size={17} /></div></div>
            <div><b>{moneyCompact(stats.paid, cur)}</b><small>{stats.paidCount} settled</small></div>
          </div>
          <div className="card stat amber">
            <div className="stat-top"><span>Awaiting payment</span><div className="stat-ico"><Icon name="clock" size={17} /></div></div>
            <div><b>{moneyCompact(stats.due, cur)}</b><small>{stats.dueCount} issued</small></div>
          </div>
          <div className="card stat">
            <div className="stat-top"><span>Cancelled</span><div className="stat-ico"><Icon name="x" size={17} /></div></div>
            <div><b>{stats.cancelledCount}</b><small>Stock auto-restored</small></div>
          </div>
        </div>
      )}

      <div className="toolbar" style={{ justifyContent: 'space-between' }}>
        <SearchInput value={q} onChange={setQ} placeholder="Search invoice #, customer or phone…" />
        <div className="chips" role="tablist" aria-label="Filter by status">
          {[
            ['', 'All', stats.total],
            ['issued', 'Issued', stats.dueCount],
            ['paid', 'Paid', stats.paidCount],
            ['cancelled', 'Cancelled', stats.cancelledCount],
          ].map(([id, label, count]) => (
            <button key={id || 'all'} type="button" className={'chip' + (status === id ? ' on' : '')} onClick={() => setStatus(id)}>
              {label} <span className="count">{count}</span>
            </button>
          ))}
        </div>
      </div>

      <ErrorNote message={error} onRetry={reload} />

      <div className="card tablewrap">
        {loading && !data ? <Spinner /> : !rows.length ? (
          data?.length ? (
            <Empty icon="search" title="No matching invoices" hint="Try a different search query or status filter." />
          ) : (
            <Empty
              icon="invoices"
              title="No invoices yet"
              hint="Create your first invoice to start tracking revenue."
              action={<button className="btn primary" onClick={() => setModal({ type: 'new' })}><Icon name="plus" size={16} /> New invoice</button>}
            />
          )
        ) : (
          <table className="rtable">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Customer</th>
                <th>Date</th>
                <th>Status</th>
                <th className="r">Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id} className="click" onClick={() => setModal({ type: 'view', id: i.id })}>
                  <td data-label="Invoice" className="strong nowrap">{i.invoice_number}</td>
                  <td data-label="Customer">
                    <div className="cell-person">
                      <Avatar name={i.customer_name} size={32} />
                      <div className="meta">
                        <b>{i.customer_name}</b>
                        <small className="mono">{i.customer_phone}</small>
                      </div>
                    </div>
                  </td>
                  <td data-label="Date" className="muted nowrap">
                    <div>{relativeDate(i.created_at)}</div>
                    <div style={{ fontSize: 11.5 }}>{dateTime(i.created_at)}</div>
                  </td>
                  <td data-label="Status"><Badge kind={statusKind[i.status]} dot>{i.status}</Badge></td>
                  <td data-label="Total" className="r mono strong nowrap">{money(i.total, cur)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modal?.type === 'new' && (
        <Modal title="New invoice" subtitle="Add line items and generate a printable receipt." wide onClose={() => setModal(null)}>
          <NewInvoice
            cur={cur}
            initialPhone={modal.phone}
            initialName={modal.name}
            onClose={() => setModal(null)}
            onCreated={(inv) => { reload(); setModal({ type: 'view', id: inv.id }) }}
          />
        </Modal>
      )}
      {modal?.type === 'view' && (
        <Modal title="Invoice preview" subtitle="Print or download the PDF receipt to share manually." xl onClose={() => setModal(null)}>
          <Detail id={modal.id} cur={cur} onChanged={reload} onClose={() => setModal(null)} />
        </Modal>
      )}
    </>
  )
}
