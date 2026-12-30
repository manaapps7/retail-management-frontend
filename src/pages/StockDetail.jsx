import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { dateTime, money, moneyCompact, num, pctOff, qty, relativeDate, useDebounced, useInfiniteList, useLoad } from '../util.js'
import {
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
  TableSkeleton,
} from '../ui.jsx'
import { AdjustForm, StockForm } from './Stock.jsx'

const HISTORY_META = {
  initial: { label: 'Initial', kind: 'blue' },
  added: { label: 'Added', kind: 'green' },
  decreased: { label: 'Decreased', kind: 'amber' },
  invoice_debit: { label: 'Invoice debit', kind: 'red' },
  invoice_restore: { label: 'Invoice restore', kind: 'green' },
}

export default function StockDetail() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { me } = useAuth()
  const cur = me.business.currency

  const [modal, setModal] = useState(null) // 'edit' | 'adjust' | null
  const [historyReloadKey, setHistoryReloadKey] = useState(0)
  const [q, setQ] = useState('')
  const [changeType, setChangeType] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const dq = useDebounced(q)

  const seeded = location.state?.item && String(location.state.item.id) === String(id)
    ? location.state.item
    : null

  const { data: fetchedItem, loading: loadingItem, error: itemError, reload: reloadItem } = useLoad(
    () => api.stockItem(id),
    [id],
  )
  const item = fetchedItem || seeded || null

  const {
    items: history,
    total,
    hasMore,
    loading: loadingHistory,
    loadingMore,
    error: historyError,
    loadMore,
    reload: reloadHistory,
  } = useInfiniteList(
    ({ limit, offset }) => api.stockHistory({
      stock_item_id: id,
      change_type: changeType,
      q: dq,
      date_from: dateFrom,
      date_to: dateTo,
      limit,
      offset,
    }),
    [id, changeType, dq, dateFrom, dateTo, historyReloadKey],
    { pageSize: 25 },
  )

  const hasFilters = Boolean(q || changeType || dateFrom || dateTo)
  const clearFilters = () => {
    setQ('')
    setChangeType('')
    setDateFrom('')
    setDateTo('')
  }

  const done = () => {
    setModal(null)
    reloadItem()
    setHistoryReloadKey((k) => k + 1)
  }

  if (loadingItem && !item) {
    return (
      <>
        <Link to="/stock" className="back-link">
          <Icon name="arrowLeft" size={16} /> Back to Stock
        </Link>
        <DetailHeroSkeleton />
        <StatCardsSkeleton count={4} />
        <div className="card" style={{ overflow: 'hidden' }}>
          <TableSkeleton rows={5} cols={5} />
        </div>
      </>
    )
  }

  if (!item && !loadingItem) {
    return (
      <>
        <Link to="/stock" className="back-link">
          <Icon name="arrowLeft" size={16} /> Back to Stock
        </Link>
        <div className="card">
          <ErrorNote message={itemError} onRetry={reloadItem} />
          <Empty
            icon="stock"
            title="Item not found"
            hint="This product may have been deleted or the link is invalid."
            action={<Link to="/stock" className="btn primary">Go to Stock</Link>}
          />
        </div>
      </>
    )
  }

  const isOut = num(item.quantity) <= 0
  const isLow = !isOut && num(item.low_stock_threshold) > 0 && num(item.quantity) <= num(item.low_stock_threshold)
  const mrp = num(item.cost_price)
  const off = pctOff(mrp, item.price)
  const stockValue = num(item.quantity) * num(item.price)

  return (
    <>
      <Link to="/stock" className="back-link">
        <Icon name="arrowLeft" size={16} /> Back to Stock
      </Link>

      <div className="cust-hero">
        <div className="cust-hero-main">
          <div
            style={{
              width: 62,
              height: 62,
              borderRadius: 18,
              display: 'grid',
              placeItems: 'center',
              flex: 'none',
              background: isOut ? 'var(--red-soft)' : isLow ? 'var(--secondary-light)' : 'var(--primary-light)',
              color: isOut ? 'var(--red)' : isLow ? 'var(--secondary-hover)' : 'var(--primary)',
              border: '1px solid ' + (isOut ? '#fecaca' : isLow ? 'var(--secondary-border)' : 'var(--primary-border)'),
            }}
          >
            <Icon name="stock" size={28} />
          </div>
          <div className="cust-hero-info">
            <div className="row" style={{ gap: 10 }}>
              <h1>{item.name}</h1>
              {isOut ? (
                <Badge kind="red" dot>Out of stock</Badge>
              ) : isLow ? (
                <Badge kind="amber" dot>Low stock</Badge>
              ) : (
                <Badge kind="green" dot>In stock</Badge>
              )}
            </div>
            <p>
              {item.sku ? <span className="mono">SKU: {item.sku}</span> : <span>No SKU</span>}
              {' · '}Unit: <b>{item.unit}</b>
              {item.description ? ` · ${item.description}` : ''}
            </p>
          </div>
        </div>

        <div className="row cust-hero-actions">
          <button type="button" className="btn soft sm" onClick={() => setModal('adjust')}>
            <Icon name="sliders" size={14} /> Adjust stock
          </button>
          <button type="button" className="btn primary sm" onClick={() => setModal('edit')}>
            <Icon name="edit" size={14} /> Edit item
          </button>
        </div>
      </div>

      <div className="stats">
        <div className={'card stat ' + (isOut ? 'red' : isLow ? 'amber' : 'accent')}>
          <div className="stat-top">
            <span>In stock</span>
            <div className="stat-ico"><Icon name="stock" size={17} /></div>
          </div>
          <div>
            <b>{qty(item.quantity)} {item.unit}</b>
            <small>
              {num(item.low_stock_threshold) > 0
                ? `Alert at ${qty(item.low_stock_threshold)} ${item.unit}`
                : 'No low-stock alert set'}
            </small>
          </div>
        </div>

        <div className="card stat green">
          <div className="stat-top">
            <span>Selling price</span>
            <div className="stat-ico"><Icon name="trendUp" size={17} /></div>
          </div>
          <div>
            <b>{money(item.price, cur)}</b>
            <small>{off > 0 ? `${off}% below MRP` : `Per ${item.unit}`}</small>
          </div>
        </div>

        <div className="card stat blue">
          <div className="stat-top">
            <span>MRP</span>
            <div className="stat-ico"><Icon name="invoices" size={17} /></div>
          </div>
          <div>
            <b>{mrp > 0 ? money(mrp, cur) : '—'}</b>
            <small>{off > 0 ? `Save ${money(mrp - num(item.price), cur)} / ${item.unit}` : 'Printed price'}</small>
          </div>
        </div>

        <div className="card stat">
          <div className="stat-top">
            <span>Stock value</span>
            <div className="stat-ico"><Icon name="wallet" size={17} /></div>
          </div>
          <div>
            <b>{moneyCompact(stockValue, cur)}</b>
            <small>At selling price</small>
          </div>
        </div>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        <div className="card-head">
          <div>
            <h2>Stock history</h2>
            <p>{total} movement {total === 1 ? 'entry' : 'entries'} for {item.name}</p>
          </div>
          <button type="button" className="btn sm soft" onClick={() => setModal('adjust')}>
            <Icon name="plus" size={14} strokeWidth={2.4} /> Adjust stock
          </button>
        </div>

        <div style={{ padding: '14px 20px 0' }}>
          <div className="filter-row" style={{ marginBottom: 12 }}>
            <SearchInput value={q} onChange={setQ} placeholder="Search invoice # or comment…" />
            <Select
              value={changeType}
              onChange={setChangeType}
              ariaLabel="Filter by change type"
              searchable={false}
              options={[
                { value: '', label: 'All changes' },
                { value: 'initial', label: 'Initial stock' },
                { value: 'added', label: 'Added' },
                { value: 'decreased', label: 'Decreased' },
                { value: 'invoice_debit', label: 'Invoice debit' },
                { value: 'invoice_restore', label: 'Invoice restore' },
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
            {hasFilters && (
              <button type="button" className="btn sm ghost" onClick={clearFilters}>
                <Icon name="x" size={14} /> Clear
              </button>
            )}
          </div>
        </div>

        <ErrorNote message={historyError} onRetry={reloadHistory} />

        {loadingHistory && !history.length ? (
          <TableSkeleton rows={5} cols={5} />
        ) : !history.length ? (
          <Empty
            icon="history"
            title={hasFilters ? 'No matching history entries' : 'No stock history yet'}
            hint={hasFilters ? 'Try clearing your search or filters.' : 'Additions, decreases with comments, and invoice debits for this item will appear here.'}
            action={hasFilters ? <button type="button" className="btn soft sm" onClick={clearFilters}>Clear filters</button> : undefined}
          />
        ) : (
          <div className="tablewrap">
            <table className="rtable">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th className="r">Change</th>
                  <th className="r">Balance</th>
                  <th>Comment / Reference</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => {
                  const meta = HISTORY_META[h.change_type] || { label: h.change_type, kind: 'gray' }
                  const delta = num(h.quantity_change)
                  const isPos = delta >= 0
                  return (
                    <tr key={h.id}>
                      <td data-label="Date" className="muted nowrap">
                        <div>{relativeDate(h.created_at)}</div>
                        <div style={{ fontSize: 11.5 }}>{dateTime(h.created_at)}</div>
                      </td>
                      <td data-label="Type">
                        <Badge kind={meta.kind} dot>{meta.label}</Badge>
                      </td>
                      <td data-label="Change" className="r mono nowrap">
                        <span className={isPos ? 'delta-pos' : 'delta-neg'}>
                          {isPos ? '+' : ''}{qty(delta)} {h.unit}
                        </span>
                      </td>
                      <td data-label="Balance" className="r mono">
                        <span className="qty-flow">
                          {qty(h.quantity_before)}
                          <Icon name="arrowRight" size={12} />
                          <b>{qty(h.quantity_after)} {h.unit}</b>
                        </span>
                      </td>
                      <td data-label="Comment">
                        <div className="row" style={{ gap: 8 }}>
                          {h.invoice_id && h.invoice_number && (
                            <button
                              type="button"
                              className="inv-link"
                              onClick={() => navigate(`/invoices?view=${h.invoice_id}`)}
                            >
                              <Icon name="invoices" size={12} />
                              {h.invoice_number}
                            </button>
                          )}
                          {!h.invoice_id && h.invoice_number && (
                            <Badge kind="gray">{h.invoice_number}</Badge>
                          )}
                          {h.comment && <span>{h.comment}</span>}
                          {!h.comment && !h.invoice_number && <span className="muted">—</span>}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <InfiniteScrollSentinel
              hasMore={hasMore}
              loadingMore={loadingMore}
              onLoadMore={loadMore}
              shown={history.length}
              total={total}
              label="entries"
            />
          </div>
        )}
      </div>

      {modal === 'edit' && (
        <Modal
          title="Edit product"
          subtitle="Update MRP, selling price, quantity, or low-stock alert."
          onClose={() => setModal(null)}
        >
          <StockForm item={item} cur={cur} onDone={done} onClose={() => setModal(null)} />
        </Modal>
      )}
      {modal === 'adjust' && (
        <Modal
          title={`Adjust stock: ${item.name}`}
          subtitle="Record restocks, shrinkage, or manual counts."
          onClose={() => setModal(null)}
        >
          <AdjustForm item={item} onDone={done} onClose={() => setModal(null)} />
        </Modal>
      )}
    </>
  )
}
