import { useCallback, useEffect, useRef, useState } from 'react'

export const num = (v) => (v === null || v === undefined || v === '' ? 0 : Number(v))

/** Windows 7-safe currency symbol/prefix (avoids missing ₹ glyph rendering as a blank box). */
export function currencySymbol(currency = 'INR') {
  if (currency === 'INR') return 'Rs.'
  const map = { USD: '$', EUR: '€', GBP: '£', AED: 'AED ' }
  return map[currency] || `${currency} `
}

export function money(v, currency = 'INR') {
  const n = num(v)
  if (currency === 'INR') {
    const abs = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(n))
    return `${n < 0 ? '-' : ''}Rs. ${abs}`
  }
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 2 }).format(n)
  } catch {
    return `${currency} ${n.toFixed(2)}`
  }
}

export function moneyCompact(v, currency = 'INR') {
  const n = num(v)
  if (currency === 'INR') {
    const sign = n < 0 ? '-' : ''
    const abs = Math.abs(n)
    if (abs >= 1e7) return `${sign}Rs. ${(abs / 1e7).toFixed(1).replace(/\.0$/, '')}Cr`
    if (abs >= 1e5) return `${sign}Rs. ${(abs / 1e5).toFixed(1).replace(/\.0$/, '')}L`
    const formatted = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(abs)
    return `${sign}Rs. ${formatted}`
  }
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      notation: Math.abs(n) >= 100000 ? 'compact' : 'standard',
      maximumFractionDigits: Math.abs(n) >= 100000 ? 1 : 0,
    }).format(n)
  } catch {
    return `${currency} ${n.toFixed(0)}`
  }
}

export const qty = (v) => String(parseFloat(num(v).toFixed(3)))

export function pctOff(mrp, price) {
  const m = num(mrp)
  const p = num(price)
  if (m <= 0 || p >= m) return 0
  return Math.round(((m - p) / m) * 1000) / 10
}

export function dateTime(v) {
  if (!v) return ''
  return new Date(v).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function shortDate(v) {
  if (!v) return ''
  return new Date(v).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function relativeDate(v) {
  if (!v) return ''
  const d = new Date(v)
  const diffMs = Date.now() - d.getTime()
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days}d ago`
  return shortDate(v)
}

export function initials(name) {
  const parts = String(name || '?').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function normalizePhone(p) {
  return String(p || '').replace(/\D/g, '').slice(-10)
}

export function whatsappHref(phone, text = '') {
  let digits = String(phone || '').replace(/\D/g, '')
  if (!digits) return null
  if (digits.length === 10) digits = '91' + digits
  const query = text ? `&text=${encodeURIComponent(text)}` : ''
  return `https://web.whatsapp.com/send?phone=${digits}${query}`
}

/** Empty strings -> null so optional fields (email, sku...) don't trip validation or unique indexes. */
export function clean(obj) {
  const out = {}
  for (const [k, v] of Object.entries(obj)) out[k] = typeof v === 'string' && v.trim() === '' ? null : typeof v === 'string' ? v.trim() : v
  return out
}

/** Tiny data-loading hook. */
export function useLoad(fn, deps = []) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const run = useCallback(async () => {
    setLoading(true)
    setError('')
    try { setData(await fn()) } catch (e) { setError(e.message) } finally { setLoading(false) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  useEffect(() => { run() }, [run])
  return { data, loading, error, reload: run }
}

/**
 * Scroll-paginated list hook for `{ items, total, limit, offset, has_more, summary? }` APIs.
 * Resets automatically when deps change and ignores stale in-flight responses.
 */
export function useInfiniteList(fetchPage, deps = [], { pageSize = 25 } = {}) {
  const [items, setItems] = useState([])
  const [summary, setSummary] = useState(null)
  const [total, setTotal] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const reqIdRef = useRef(0)
  const offsetRef = useRef(0)
  const loadingMoreRef = useRef(false)
  const hasMoreRef = useRef(false)
  const fetchRef = useRef(fetchPage)
  fetchRef.current = fetchPage

  const loadFirst = useCallback(async () => {
    const id = ++reqIdRef.current
    offsetRef.current = 0
    hasMoreRef.current = false
    loadingMoreRef.current = false
    setLoading(true)
    setLoadingMore(false)
    setError('')
    try {
      const res = await fetchRef.current({ limit: pageSize, offset: 0 })
      if (id !== reqIdRef.current) return
      const rows = Array.isArray(res) ? res : (res?.items || [])
      const nextHasMore = Array.isArray(res) ? false : Boolean(res?.has_more)
      setItems(rows)
      setTotal(Array.isArray(res) ? rows.length : (res?.total ?? rows.length))
      setSummary(Array.isArray(res) ? null : (res?.summary ?? null))
      setHasMore(nextHasMore)
      hasMoreRef.current = nextHasMore
      offsetRef.current = rows.length
    } catch (e) {
      if (id !== reqIdRef.current) return
      setError(e.message)
    } finally {
      if (id === reqIdRef.current) setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, pageSize])

  useEffect(() => {
    loadFirst()
  }, [loadFirst])

  const loadMore = useCallback(async () => {
    if (loadingMoreRef.current || !hasMoreRef.current) return
    const id = reqIdRef.current
    loadingMoreRef.current = true
    setLoadingMore(true)
    setError('')
    try {
      const res = await fetchRef.current({ limit: pageSize, offset: offsetRef.current })
      if (id !== reqIdRef.current) return
      const rows = Array.isArray(res) ? res : (res?.items || [])
      const nextHasMore = Array.isArray(res) ? false : Boolean(res?.has_more)
      setItems((prev) => [...prev, ...rows])
      setTotal(Array.isArray(res) ? rows.length : (res?.total ?? offsetRef.current + rows.length))
      if (!Array.isArray(res) && res?.summary !== undefined) setSummary(res.summary)
      setHasMore(nextHasMore)
      hasMoreRef.current = nextHasMore
      offsetRef.current += rows.length
    } catch (e) {
      if (id !== reqIdRef.current) return
      setError(e.message)
    } finally {
      if (id === reqIdRef.current) {
        loadingMoreRef.current = false
        setLoadingMore(false)
      }
    }
  }, [pageSize])

  return { items, summary, total, hasMore, loading, loadingMore, error, loadMore, reload: loadFirst }
}

export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value)
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t) }, [value, ms])
  return v
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
const two = (n) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : ''))
const three = (n) => (n >= 100 ? ONES[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' : '') : '') + (n % 100 ? two(n % 100) : '')
function words(n) {
  if (n === 0) return 'Zero'
  const parts = []
  const cr = Math.floor(n / 1e7); n %= 1e7
  const lk = Math.floor(n / 1e5); n %= 1e5
  const th = Math.floor(n / 1e3); n %= 1e3
  if (cr) parts.push(words(cr) + ' Crore')
  if (lk) parts.push(two(lk) + ' Lakh')
  if (th) parts.push(two(th) + ' Thousand')
  if (n) parts.push(three(n))
  return parts.join(' ')
}
/** Indian-style amount in words, e.g. "Rupees One Thousand Four Hundred Eighty and Fifty Paise Only". INR only. */
export function amountInWords(v) {
  const total = Math.round(num(v) * 100)
  const major = Math.floor(total / 100)
  const minor = total % 100
  return `Rupees ${words(major)}${minor ? ` and ${words(minor)} Paise` : ''} Only`
}
