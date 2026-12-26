import { useMemo, useState } from 'react'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { clean, money, moneyCompact, num, pctOff, qty, useDebounced, useLoad } from '../util.js'
import { Badge, Empty, ErrorNote, Field, Icon, Modal, PageHead, SearchInput, Spinner, useFormValidation, useToast } from '../ui.jsx'

function StockForm({ item, cur, onDone, onClose }) {
  const toast = useToast()
  const { errors, validate, clear } = useFormValidation()
  const [f, setF] = useState({
    name: item?.name ?? '', sku: item?.sku ?? '', unit: item?.unit ?? 'pcs', description: item?.description ?? '',
    price: item?.price ?? '', cost_price: item?.cost_price ?? '',
    quantity: item?.quantity ?? '0', low_stock_threshold: item?.low_stock_threshold ?? '0',
  })
  const [priceEdited, setPriceEdited] = useState(Boolean(item && item.price !== '' && item.price !== null))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); clear(k) }

  const onMrpChange = (e) => {
    const val = e.target.value
    setF((prev) => ({
      ...prev,
      cost_price: val,
      price: !priceEdited || prev.price === '' ? val : prev.price,
    }))
    clear('cost_price')
    if (!priceEdited || f.price === '') clear('price')
  }

  const onPriceChange = (e) => {
    const val = e.target.value
    setPriceEdited(val !== '')
    setF((prev) => ({ ...prev, price: val }))
    clear('price')
  }

  const mrpNum = num(f.cost_price)
  const sellNum = num(f.price)
  const autoDiscPct = pctOff(mrpNum, sellNum)
  const autoDiscAmt = mrpNum > 0 && sellNum < mrpNum ? Math.round((mrpNum - sellNum) * 100) / 100 : 0

  async function submit(e) {
    e.preventDefault()
    if (!validate(e.currentTarget)) return
    setBusy(true)
    setError('')
    const body = clean({
      ...f,
      price: num(f.price),
      cost_price: num(f.cost_price),
      tax_percent: 0,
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
    <form className="stack" noValidate onSubmit={submit}>
      <ErrorNote message={error} />
      <div className="grid2">
        <Field label="Product name *" error={errors.name}>
          <input name="name" required value={f.name} onChange={set('name')} placeholder="e.g. Product Name" autoFocus />
        </Field>
        <Field label="SKU / Code" error={errors.sku}>
          <input name="sku" value={f.sku} onChange={set('sku')} placeholder="Optional" />
        </Field>
      </div>
      <div className="grid2">
        <Field label="MRP *" error={errors.cost_price} hint="Auto-fills selling price while typing">
          <input name="cost_price" required type="number" min="0" step="1" value={f.cost_price} onChange={onMrpChange} placeholder="0" />
        </Field>
        <Field label="Selling price *" error={errors.price} hint={autoDiscPct > 0 ? `${autoDiscPct}% below MRP` : 'Edit to offer a lower price'}>
          <input name="price" required type="number" min="0" step="1" value={f.price} onChange={onPriceChange} placeholder="0" />
        </Field>
      </div>

      {autoDiscAmt > 0 && (
        <div className="mrp-banner">
          <span>Auto discount from MRP</span>
          <span>{autoDiscPct}% off · Save {money(autoDiscAmt, cur)}</span>
        </div>
      )}
      {mrpNum > 0 && f.price !== '' && sellNum > mrpNum && (
        <div className="note warn" style={{ marginBottom: 0 }}>
          <Icon name="alert" size={16} />
          <span>Selling price is higher than MRP ({money(mrpNum, cur)}).</span>
        </div>
      )}

      <div className="grid3">
        <Field label="Quantity" error={errors.quantity}>
          <input name="quantity" type="number" min="0" step="1" value={f.quantity} onChange={set('quantity')} />
        </Field>
        <Field label="Unit" error={errors.unit}>
          <input name="unit" value={f.unit} onChange={set('unit')} placeholder="pcs, kg, box" />
        </Field>
        <Field label="Low-stock alert" error={errors.low_stock_threshold}>
          <input name="low_stock_threshold" type="number" min="0" step="1" value={f.low_stock_threshold} onChange={set('low_stock_threshold')} />
        </Field>
      </div>
      <Field label="Description" error={errors.description}>
        <textarea name="description" value={f.description} onChange={set('description')} placeholder="Optional details…" />
      </Field>
      <div className="actions">
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : item ? 'Save changes' : 'Add item'}</button>
      </div>
    </form>
  )
}

function AdjustForm({ item, onDone, onClose }) {
  const toast = useToast()
  const { errors, validate, clear } = useFormValidation()
  const [delta, setDelta] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const nextQty = Math.max(0, num(item.quantity) + num(delta))

  async function submit(e) {
    e.preventDefault()
    if (!validate(e.currentTarget)) return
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
    <form className="stack" noValidate onSubmit={submit}>
      <ErrorNote message={error} />
      <div className="card" style={{ padding: 14, background: 'var(--bg)', boxShadow: 'none' }}>
        <div className="row-between">
          <div>
            <div className="muted" style={{ fontSize: 12 }}>Current stock</div>
            <b style={{ fontSize: 18 }}>{qty(item.quantity)} {item.unit}</b>
          </div>
          <Icon name="arrowRight" size={18} className="muted" />
          <div style={{ textAlign: 'right' }}>
            <div className="muted" style={{ fontSize: 12 }}>After update</div>
            <b style={{ fontSize: 18, color: 'var(--accent)' }}>{qty(nextQty)} {item.unit}</b>
          </div>
        </div>
      </div>
      <Field label="Adjust by *" error={errors.delta} hint="Use a positive number to add stock or negative to remove.">
        <input name="delta" required type="number" step="1" value={delta} onChange={(e) => { setDelta(e.target.value); clear('delta') }} placeholder="+10 or -2" autoFocus />
      </Field>
      <Field label="Reason">
        <input name="reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Restock, damaged, return, audit…" />
      </Field>
      <div className="actions">
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={busy || !num(delta)}>{busy ? 'Applying…' : 'Apply adjustment'}</button>
      </div>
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

  const stats = useMemo(() => {
    const items = data || []
    const out = items.filter((i) => num(i.quantity) <= 0).length
    const lowCount = items.filter((i) => num(i.quantity) > 0 && num(i.low_stock_threshold) > 0 && num(i.quantity) <= num(i.low_stock_threshold)).length
    const value = items.reduce((t, i) => t + num(i.quantity) * num(i.price), 0)
    return { total: items.length, out, lowCount, value }
  }, [data])

  async function remove(item) {
    if (!window.confirm(`Delete "${item.name}"? Past invoices keep their own copy.`)) return
    try { await api.deleteStock(item.id); toast('Item deleted'); reload() } catch (e) { toast(e.message, 'err') }
  }

  return (
    <>
      <PageHead title="Stock" sub="Track products, MRP, selling price, and inventory levels.">
        <button className="btn primary" onClick={() => setModal({ type: 'edit' })}>
          <Icon name="plus" size={16} strokeWidth={2.4} />
          Add item
        </button>
      </PageHead>

      {data && (
        <div className="stats">
          <div className="card stat accent">
            <div className="stat-top"><span>Products</span><div className="stat-ico"><Icon name="stock" size={17} /></div></div>
            <div><b>{stats.total}</b><small>Active SKUs</small></div>
          </div>
          <div className="card stat green">
            <div className="stat-top"><span>Stock value</span><div className="stat-ico"><Icon name="wallet" size={17} /></div></div>
            <div><b>{moneyCompact(stats.value, cur)}</b><small>At selling price</small></div>
          </div>
          <div className="card stat amber">
            <div className="stat-top"><span>Low stock</span><div className="stat-ico"><Icon name="alert" size={17} /></div></div>
            <div><b>{stats.lowCount}</b><small>At or below threshold</small></div>
          </div>
          <div className="card stat red">
            <div className="stat-top"><span>Out of stock</span><div className="stat-ico"><Icon name="x" size={17} /></div></div>
            <div><b>{stats.out}</b><small>Needs restocking</small></div>
          </div>
        </div>
      )}

      <div className="toolbar" style={{ justifyContent: 'space-between' }}>
        <SearchInput value={q} onChange={setQ} placeholder="Search product name or SKU…" />
        <div className="chips">
          <button type="button" className={'chip' + (!low ? ' on' : '')} onClick={() => setLow(false)}>All items</button>
          <button type="button" className={'chip' + (low ? ' on' : '')} onClick={() => setLow(true)}>
            <Icon name="alert" size={13} /> Low stock only
          </button>
        </div>
      </div>

      <ErrorNote message={error} onRetry={reload} />

      <div className="card tablewrap">
        {loading && !data ? <Spinner /> : !data?.length ? (
          <Empty
            icon="stock"
            title={q || low ? 'No matching items' : 'No stock yet'}
            hint={q || low ? 'Try clearing your search or filter.' : 'Add your first product to start creating invoices.'}
            action={!q && !low ? (
              <button className="btn primary" onClick={() => setModal({ type: 'edit' })}>
                <Icon name="plus" size={16} /> Add item
              </button>
            ) : undefined}
          />
        ) : (
          <table className="rtable">
            <thead>
              <tr>
                <th>Item</th>
                <th className="r">MRP</th>
                <th className="r">Selling price</th>
                <th className="r">In stock</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.map((it) => {
                const isOut = num(it.quantity) <= 0
                const isLow = !isOut && num(it.low_stock_threshold) > 0 && num(it.quantity) <= num(it.low_stock_threshold)
                const mrp = num(it.cost_price)
                const off = pctOff(mrp, it.price)
                return (
                  <tr key={it.id}>
                    <td data-label="Item">
                      <div className="strong">{it.name}</div>
                      {it.sku && <div className="muted" style={{ fontSize: 12 }}>SKU: {it.sku}</div>}
                    </td>
                    <td data-label="MRP" className="r mono">
                      {mrp > 0 ? (
                        <span className={off > 0 ? 'mrp-strike' : 'muted'}>{money(mrp, cur)}</span>
                      ) : <span className="muted">—</span>}
                    </td>
                    <td data-label="Selling price" className="r mono">
                      <div className="strong">{money(it.price, cur)}</div>
                      {off > 0 && <div style={{ fontSize: 11, color: 'var(--green)', fontWeight: 700 }}>{off}% off</div>}
                    </td>
                    <td data-label="In stock" className="r mono nowrap">{qty(it.quantity)} {it.unit}</td>
                    <td data-label="Status">
                      {isOut ? <Badge kind="red" dot>Out</Badge> : isLow ? <Badge kind="amber" dot>Low</Badge> : <Badge kind="green" dot>In stock</Badge>}
                    </td>
                    <td data-label="" className="r nowrap">
                      <div className="row-actions">
                        <button className="btn xs soft" onClick={() => setModal({ type: 'adjust', item: it })}>Adjust</button>
                        <button type="button" className="icon-btn sm" title="Edit item" onClick={() => setModal({ type: 'edit', item: it })}>
                          <Icon name="edit" size={15} />
                        </button>
                        <button type="button" className="icon-btn sm danger" title="Delete item" onClick={() => remove(it)}>
                          <Icon name="trash" size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {modal?.type === 'edit' && (
        <Modal
          title={modal.item ? 'Edit product' : 'Add product'}
          subtitle={modal.item ? 'Update MRP, selling price, or inventory alerts.' : 'Add a new item to your stock catalog.'}
          onClose={() => setModal(null)}
        >
          <StockForm item={modal.item} cur={cur} onDone={done} onClose={() => setModal(null)} />
        </Modal>
      )}
      {modal?.type === 'adjust' && (
        <Modal
          title={`Adjust stock: ${modal.item.name}`}
          subtitle="Record restocks, shrinkage, or manual counts."
          onClose={() => setModal(null)}
        >
          <AdjustForm item={modal.item} onDone={done} onClose={() => setModal(null)} />
        </Modal>
      )}
    </>
  )
}
