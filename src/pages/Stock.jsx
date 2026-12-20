import { useState } from 'react'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { clean, money, num, qty, useDebounced, useLoad } from '../util.js'
import { Badge, Empty, ErrorNote, Field, Modal, PageHead, Spinner, useToast } from '../ui.jsx'

function StockForm({ item, onDone }) {
  const toast = useToast()
  const [f, setF] = useState({
    name: item?.name ?? '', sku: item?.sku ?? '', unit: item?.unit ?? 'pcs', description: item?.description ?? '',
    price: item?.price ?? '', cost_price: item?.cost_price ?? '', tax_percent: item?.tax_percent ?? '0',
    quantity: item?.quantity ?? '0', low_stock_threshold: item?.low_stock_threshold ?? '0',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const body = clean({
      ...f,
      price: num(f.price),
      cost_price: f.cost_price === '' || f.cost_price === null ? null : num(f.cost_price),
      tax_percent: num(f.tax_percent),
      quantity: num(f.quantity),
      low_stock_threshold: num(f.low_stock_threshold),
    })
    try {
      if (item) await api.updateStock(item.id, body)
      else await api.createStock(body)
      toast(item ? 'Item updated' : 'Item added')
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
        <Field label="Name *"><input required value={f.name} onChange={set('name')} autoFocus /></Field>
        <Field label="SKU"><input value={f.sku} onChange={set('sku')} /></Field>
      </div>
      <div className="grid3">
        <Field label="Selling price *"><input required type="number" min="0" step="0.01" value={f.price} onChange={set('price')} /></Field>
        <Field label="Cost price"><input type="number" min="0" step="0.01" value={f.cost_price} onChange={set('cost_price')} /></Field>
        <Field label="Tax %"><input type="number" min="0" max="100" step="0.01" value={f.tax_percent} onChange={set('tax_percent')} /></Field>
      </div>
      <div className="grid3">
        <Field label="Quantity"><input type="number" min="0" step="0.001" value={f.quantity} onChange={set('quantity')} /></Field>
        <Field label="Unit"><input value={f.unit} onChange={set('unit')} placeholder="pcs, kg, box" /></Field>
        <Field label="Low-stock alert at"><input type="number" min="0" step="0.001" value={f.low_stock_threshold} onChange={set('low_stock_threshold')} /></Field>
      </div>
      <Field label="Description"><textarea value={f.description} onChange={set('description')} /></Field>
      <div className="actions"><button className="btn primary" disabled={busy}>{busy ? 'Saving…' : item ? 'Save changes' : 'Add item'}</button></div>
    </form>
  )
}

function AdjustForm({ item, onDone }) {
  const toast = useToast()
  const [delta, setDelta] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api.adjustStock(item.id, clean({ delta: num(delta), reason }))
      toast('Stock updated')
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
      <p className="muted">Currently <b>{qty(item.quantity)} {item.unit}</b> in stock. Use a negative number to remove stock.</p>
      <Field label="Change by *"><input required type="number" step="0.001" value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="+10 or -2" autoFocus /></Field>
      <Field label="Reason"><input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Restock, damaged, ..." /></Field>
      <div className="actions"><button className="btn primary" disabled={busy || !num(delta)}>Apply</button></div>
    </form>
  )
}

export default function Stock() {
  const { me } = useAuth()
  const toast = useToast()
  const cur = me.business.currency
  const [q, setQ] = useState('')
  const [low, setLow] = useState(false)
  const dq = useDebounced(q)
  const { data, loading, error, reload } = useLoad(() => api.stock({ q: dq, low_stock: low, limit: 200 }), [dq, low])
  const [modal, setModal] = useState(null) // {type:'edit'|'adjust', item?}

  const done = () => { setModal(null); reload() }

  async function remove(item) {
    if (!window.confirm(`Delete "${item.name}"? Past invoices keep their own copy.`)) return
    try { await api.deleteStock(item.id); toast('Item deleted'); reload() } catch (e) { toast(e.message, 'err') }
  }

  return (
    <>
      <PageHead title="Stock" sub="Products you sell and how many you have left.">
        <button className="btn primary" onClick={() => setModal({ type: 'edit' })}>+ Add item</button>
      </PageHead>

      <div className="toolbar">
        <input placeholder="Search name or SKU…" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="check"><input type="checkbox" checked={low} onChange={(e) => setLow(e.target.checked)} /> Low stock only</label>
      </div>
      <ErrorNote message={error} onRetry={reload} />

      <div className="card tablewrap">
        {loading && !data ? <Spinner /> : !data?.length ? (
          <Empty title={q || low ? 'No matching items' : 'No stock yet'} hint={q || low ? 'Try a different search.' : 'Add your first product to start billing.'} />
        ) : (
          <table className="rtable">
            <thead>
              <tr><th>Item</th><th className="r">Price</th><th className="r">Tax</th><th className="r">In stock</th><th /></tr>
            </thead>
            <tbody>
              {data.map((it) => {
                const isLow = num(it.quantity) <= num(it.low_stock_threshold)
                return (
                  <tr key={it.id}>
                    <td data-label="Item">
                      <div className="strong">{it.name}</div>
                      {it.sku && <div className="muted">{it.sku}</div>}
                    </td>
                    <td data-label="Price" className="r mono">{money(it.price, cur)}</td>
                    <td data-label="Tax" className="r mono muted">{qty(it.tax_percent)}%</td>
                    <td data-label="In stock" className="r mono nowrap">
                      {qty(it.quantity)} {it.unit}{' '}
                      {num(it.quantity) === 0 ? <Badge kind="red">Out</Badge> : isLow && num(it.low_stock_threshold) > 0 ? <Badge kind="amber">Low</Badge> : null}
                    </td>
                    <td data-label="" className="r nowrap">
                      <button className="btn sm" onClick={() => setModal({ type: 'adjust', item: it })}>Adjust</button>{' '}
                      <button className="btn sm" onClick={() => setModal({ type: 'edit', item: it })}>Edit</button>{' '}
                      <button className="btn sm danger" onClick={() => remove(it)}>Delete</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {modal?.type === 'edit' && (
        <Modal title={modal.item ? 'Edit item' : 'Add item'} onClose={() => setModal(null)}>
          <StockForm item={modal.item} onDone={done} />
        </Modal>
      )}
      {modal?.type === 'adjust' && (
        <Modal title={`Adjust stock: ${modal.item.name}`} onClose={() => setModal(null)}>
          <AdjustForm item={modal.item} onDone={done} />
        </Modal>
      )}
    </>
  )
}
