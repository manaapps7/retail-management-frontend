import { useEffect, useMemo, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { api } from '../api.js'
import InvoiceTemplate, { FitPaper, TEMPLATES } from '../InvoiceTemplate.jsx'
import { useAuth } from '../auth.jsx'
import { clean, dateTime, money, num, qty, useLoad } from '../util.js'
import { Badge, Empty, ErrorNote, Field, Modal, PageHead, Spinner, statusKind, useToast, waKind, waLabel } from '../ui.jsx'

const PAYMENT_METHODS = ['Cash', 'UPI', 'Card', 'Bank transfer', 'Other']
let lineKey = 0
const newLine = () => ({ key: ++lineKey, stock_item_id: '', quantity: '1', unit_price: '' })

/* ------------------------------------------------------------------ */
/* New invoice                                                         */
/* ------------------------------------------------------------------ */
function NewInvoice({ cur, onCreated, onClose }) {
  const toast = useToast()
  const { data: stock, loading, error: stockError } = useLoad(() => api.stock({ limit: 200 }), [])
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const [returning, setReturning] = useState(false)
  const [lines, setLines] = useState([newLine()])
  const [discount, setDiscount] = useState('')
  const [method, setMethod] = useState('Cash')
  const [notes, setNotes] = useState('')
  const [sendWa, setSendWa] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const byId = useMemo(() => Object.fromEntries((stock || []).map((s) => [s.id, s])), [stock])

  async function lookupPhone() {
    if (phone.trim().length < 6) return
    try {
      const c = await api.customerByPhone(phone.trim())
      setName(c.name)
      setReturning(true)
    } catch {
      setReturning(false)
    }
  }

  const setLine = (key, patch) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)))

  const priced = lines.map((l) => {
    const item = byId[l.stock_item_id]
    if (!item) return { ...l, sub: 0, tax: 0 }
    const price = l.unit_price === '' ? num(item.price) : num(l.unit_price)
    const sub = Math.round(num(l.quantity) * price * 100) / 100
    const tax = Math.round(sub * num(item.tax_percent)) / 100
    return { ...l, item, price, sub, tax }
  })
  const subtotal = priced.reduce((a, l) => a + l.sub, 0)
  const tax = priced.reduce((a, l) => a + l.tax, 0)
  const total = subtotal + tax - num(discount)

  async function submit(e) {
    e.preventDefault()
    setError('')
    const filled = lines.filter((l) => l.stock_item_id)
    if (!filled.length) return setError('Add at least one item.')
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
        discount: num(discount),
        ...clean({ payment_method: method, notes }),
        send_whatsapp: sendWa,
      })
      if (inv.whatsapp_status === 'failed' && sendWa) toast(`Invoice ${inv.invoice_number} created, but WhatsApp failed: ${inv.whatsapp_error || 'unknown error'}`, 'warn')
      else toast(`Invoice ${inv.invoice_number} created${inv.whatsapp_status === 'sent' ? ' and sent on WhatsApp' : ''}`)
      onCreated(inv)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <Spinner />

  return (
    <form className="stack" onSubmit={submit}>
      <ErrorNote message={stockError || error} />
      {!stock?.length && !stockError && <div className="note info">You have no stock items yet. Add some on the Stock page first.</div>}

      <div className="grid2">
        <Field label="Customer phone *" hint={returning ? 'Returning customer, name filled in' : 'Customer is saved by phone number'}>
          <input required value={phone} onChange={(e) => { setPhone(e.target.value); setReturning(false) }} onBlur={lookupPhone} placeholder="98765 43210" autoFocus />
        </Field>
        <Field label="Customer name *">
          <input required value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
      </div>

      <div>
        <div className="lineheads"><span>Item</span><span>Qty</span><span>Price</span><span className="r">Amount</span><span /></div>
        <div className="lines">
          {priced.map((l) => (
            <div className="line" key={l.key}>
              <select required value={l.stock_item_id} onChange={(e) => setLine(l.key, { stock_item_id: e.target.value, unit_price: '' })} aria-label="Item">
                <option value="">Select item…</option>
                {(stock || []).map((s) => (
                  <option key={s.id} value={s.id} disabled={num(s.quantity) <= 0}>
                    {s.name} ({num(s.quantity) <= 0 ? 'out of stock' : `${qty(s.quantity)} ${s.unit} left`})
                  </option>
                ))}
              </select>
              <input type="number" required min="0.001" step="0.001" value={l.quantity} onChange={(e) => setLine(l.key, { quantity: e.target.value })} aria-label="Quantity" />
              <input type="number" min="0" step="0.01" value={l.unit_price} placeholder={l.item ? String(num(l.item.price)) : ''} onChange={(e) => setLine(l.key, { unit_price: e.target.value })} aria-label="Unit price" />
              <div className="amt mono">{money(l.sub, cur)}</div>
              <button type="button" className="icon" disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} aria-label="Remove line">✕</button>
            </div>
          ))}
        </div>
        <button type="button" className="btn sm" style={{ marginTop: 10 }} onClick={() => setLines((ls) => [...ls, newLine()])}>+ Add item</button>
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
          <Field label="Notes"><textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        </div>
        <div className="stack">
          <Field label="Discount"><input type="number" min="0" step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="0" /></Field>
          <div className="totals">
            <div><span className="muted">Subtotal</span><span className="mono">{money(subtotal, cur)}</span></div>
            <div><span className="muted">Tax</span><span className="mono">{money(tax, cur)}</span></div>
            {num(discount) > 0 && <div><span className="muted">Discount</span><span className="mono">- {money(discount, cur)}</span></div>}
            <div className="grand"><span>Total</span><span className="mono">{money(total, cur)}</span></div>
          </div>
        </div>
      </div>

      <div className="row" style={{ justifyContent: 'space-between' }}>
        <label className="check"><input type="checkbox" checked={sendWa} onChange={(e) => setSendWa(e.target.checked)} /> Send receipt on WhatsApp</label>
        <div className="row">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy || !stock?.length}>{busy ? 'Creating…' : 'Generate invoice'}</button>
        </div>
      </div>
    </form>
  )
}

/* ------------------------------------------------------------------ */
/* Invoice detail: template preview, print, actions                    */
/* ------------------------------------------------------------------ */
const loadTemplate = () => { try { return localStorage.getItem('rms_template') || 'modern' } catch { return 'modern' } }

function Detail({ id, cur, onChanged, onClose }) {
  const toast = useToast()
  const { me } = useAuth()
  const { data: inv, loading, error, reload } = useLoad(() => api.invoice(id), [id])
  const [busy, setBusy] = useState('')
  const [tpl, setTpl] = useState(loadTemplate)
  const [receiptH, setReceiptH] = useState(200) // mm; measured just before printing
  const tplInfo = TEMPLATES.find((t) => t.id === tpl) || TEMPLATES[0]

  const pickTemplate = (t) => { setTpl(t); try { localStorage.setItem('rms_template', t) } catch { /* ignore */ } }

  async function act(name, fn, okMsg) {
    setBusy(name)
    try {
      const res = await fn()
      if (okMsg) toast(typeof okMsg === 'function' ? okMsg(res) : okMsg, res?.whatsapp_status === 'failed' && name === 'wa' ? 'warn' : 'ok')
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
      const r = await api.invoicePdf(id)
      const url = URL.createObjectURL(await r.blob())
      const a = document.createElement('a')
      a.href = url
      a.download = `${inv.invoice_number}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 10000)
    } catch (e) {
      toast(e.message, 'err')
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
  const props = { business: me.business, invoice: inv, cur }
  return (
    <>
      <div className="pv-top">
        <div className="row">
          <Badge kind={statusKind[inv.status]}>{inv.status}</Badge>
          <Badge kind={waKind[inv.whatsapp_status]}>WhatsApp: {waLabel[inv.whatsapp_status]}</Badge>
        </div>
        <div className="seg" role="tablist" aria-label="Invoice template">
          {TEMPLATES.map((t) => (
            <button key={t.id} type="button" className={tpl === t.id ? 'on' : ''} onClick={() => pickTemplate(t.id)}>{t.label}</button>
          ))}
        </div>
      </div>
      {inv.whatsapp_status === 'failed' && inv.whatsapp_error && <div className="note err">{inv.whatsapp_error}</div>}

      <div className="pv-top">
        <div className="row">
          <button className="btn primary" disabled={!!busy} onClick={print}>Print</button>
          <button className="btn" disabled={!!busy} onClick={downloadPdf}>{busy === 'pdf' ? 'Preparing…' : 'Download PDF'}</button>
          {!cancelled && (
            <button className="btn" disabled={!!busy} onClick={() => act('wa', () => api.resendWhatsapp(id), (r) => (r.whatsapp_status === 'sent' ? 'Sent on WhatsApp' : 'WhatsApp failed: ' + (r.whatsapp_error || 'unknown error')))}>
              {busy === 'wa' ? 'Sending…' : inv.whatsapp_status === 'sent' ? 'Resend on WhatsApp' : 'Send on WhatsApp'}
            </button>
          )}
          {inv.status === 'issued' && (
            <button className="btn" disabled={!!busy} onClick={() => act('paid', () => api.updateInvoice(id, { status: 'paid' }), 'Marked as paid')}>Mark as paid</button>
          )}
        </div>
        <div className="row">
          {!cancelled && (
            <button className="btn danger" disabled={!!busy} onClick={() => window.confirm('Cancel this invoice? Stock will be restored.') && act('cancel', () => api.cancelInvoice(id), 'Invoice cancelled, stock restored')}>Cancel invoice</button>
          )}
          {cancelled && (
            <button className="btn danger" disabled={!!busy} onClick={async () => {
              if (!window.confirm('Permanently delete this invoice?')) return
              setBusy('del')
              try { await api.deleteInvoice(id); toast('Invoice deleted'); onChanged(); onClose() } catch (e) { toast(e.message, 'err'); setBusy('') }
            }}>Delete</button>
          )}
        </div>
      </div>

      <div className="pv-stage">
        <FitPaper width={tplInfo.width}>
          <InvoiceTemplate template={tpl} {...props} />
        </FitPaper>
      </div>

      {/* Unscaled copy used only by the browser's print dialog */}
      {createPortal(
        <div className="print-root">
          <style>{`@media print { @page { size: ${tpl === 'receipt' ? `80mm ${receiptH}mm` : 'A4'}; margin: 0; } }`}</style>
          <InvoiceTemplate template={tpl} {...props} />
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
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const { data, loading, error, reload } = useLoad(() => api.invoices({ limit: 200 }), [])
  const [modal, setModal] = useState(null) // {type:'new'} | {type:'view', id}

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('new')) setModal({ type: 'new' })
  }, [])

  const stats = useMemo(() => {
    const live = (data || []).filter((i) => i.status !== 'cancelled')
    const sum = (a) => a.reduce((t, i) => t + num(i.total), 0)
    return {
      billed: sum(live),
      paid: sum(live.filter((i) => i.status === 'paid')),
      due: sum(live.filter((i) => i.status === 'issued')),
      count: live.length,
    }
  }, [data])

  const rows = useMemo(() => {
    const n = q.trim().toLowerCase()
    return (data || []).filter((i) => (!status || i.status === status) &&
      (!n || i.invoice_number.toLowerCase().includes(n) || (i.customer_name || '').toLowerCase().includes(n) || (i.customer_phone || '').includes(n)))
  }, [data, status, q])

  return (
    <>
      <PageHead title="Invoices" sub="Bill a customer, save the receipt, and send it on WhatsApp.">
        <button className="btn primary" onClick={() => setModal({ type: 'new' })}>+ New invoice</button>
      </PageHead>

      {data && (
        <div className="stats">
          <div className="card stat accent"><span>Total billed</span><b>{money(stats.billed, cur)}</b><small>{stats.count} invoices</small></div>
          <div className="card stat green"><span>Paid</span><b>{money(stats.paid, cur)}</b></div>
          <div className="card stat amber"><span>Awaiting payment</span><b>{money(stats.due, cur)}</b></div>
          <div className="card stat"><span>Cancelled</span><b>{data.length - stats.count}</b></div>
        </div>
      )}

      <div className="toolbar">
        <input placeholder="Search invoice, customer or phone…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option>
          <option value="issued">Issued</option>
          <option value="paid">Paid</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>
      <ErrorNote message={error} onRetry={reload} />

      <div className="card tablewrap">
        {loading && !data ? <Spinner /> : !rows.length ? (
          data?.length ? <Empty title="No matching invoices" hint="Try a different search or filter." /> : (
            <Empty title="No invoices yet" hint="Create your first invoice to see it here." action={<button className="btn primary" onClick={() => setModal({ type: 'new' })}>+ New invoice</button>} />
          )
        ) : (
          <table className="rtable">
            <thead><tr><th>Invoice</th><th>Customer</th><th>Date</th><th>Status</th><th>WhatsApp</th><th className="r">Total</th></tr></thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id} className="click" onClick={() => setModal({ type: 'view', id: i.id })}>
                  <td data-label="Invoice" className="strong nowrap">{i.invoice_number}</td>
                  <td data-label="Customer">
                    <div>{i.customer_name}</div>
                    <div className="muted">{i.customer_phone}</div>
                  </td>
                  <td data-label="Date" className="muted nowrap">{dateTime(i.created_at)}</td>
                  <td data-label="Status"><Badge kind={statusKind[i.status]}>{i.status}</Badge></td>
                  <td data-label="WhatsApp"><Badge kind={waKind[i.whatsapp_status]}>{waLabel[i.whatsapp_status]}</Badge></td>
                  <td data-label="Total" className="r mono strong">{money(i.total, cur)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modal?.type === 'new' && (
        <Modal title="New invoice" wide onClose={() => setModal(null)}>
          <NewInvoice cur={cur} onClose={() => setModal(null)} onCreated={(inv) => { reload(); setModal({ type: 'view', id: inv.id }) }} />
        </Modal>
      )}
      {modal?.type === 'view' && (
        <Modal title="Invoice" xl onClose={() => setModal(null)}>
          <Detail id={modal.id} cur={cur} onChanged={reload} onClose={() => setModal(null)} />
        </Modal>
      )}
    </>
  )
}
