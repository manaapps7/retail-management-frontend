import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { initials } from './util.js'

const ICON_PATHS = {
  dashboard: <><rect x="3" y="3" width="7" height="9" rx="2" /><rect x="14" y="3" width="7" height="5" rx="2" /><rect x="14" y="12" width="7" height="9" rx="2" /><rect x="3" y="16" width="7" height="5" rx="2" /></>,
  invoices: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h8M8 17h5" /></>,
  stock: <><path d="m7.5 4.27 9 5.15" /><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /><path d="m3.3 7 8.7 5 8.7-5M12 22V12" /></>,
  customers: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" /></>,
  business: <><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v4M9 10h.01M15 10h.01" /></>,
  shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="m9 12 2 2 4-4" /></>,
  palette: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M9 21V9" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M20 21a8 8 0 1 0-16 0" /></>,
  logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  x: <><path d="M18 6 6 18M6 6l12 12" /></>,
  edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" /></>,
  trash: <><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" /></>,
  eye: <><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></>,
  phone: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />,
  mail: <><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" /></>,
  mapPin: <><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" /></>,
  message: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  printer: <><polyline points="6 9 6 2 18 2 18 9" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect x="6" y="14" width="12" height="8" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></>,
  check: <polyline points="20 6 9 17 4 12" />,
  checkCircle: <><circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" /></>,
  alert: <><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" /><path d="M12 9v4M12 17h.01" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></>,
  trendUp: <><polyline points="22 7 13.5 15.5 8.5 10.5 2 17" /><polyline points="16 7 22 7 22 13" /></>,
  wallet: <><path d="M21 12V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5Z" /><path d="M16 12h5v4h-5a2 2 0 0 1 0-4Z" /></>,
  arrowLeft: <><path d="M19 12H5M12 19l-7-7 7-7" /></>,
  arrowRight: <><path d="M5 12h14M12 5l7 7-7 7" /></>,
  arrowUpRight: <><path d="M7 17 17 7M7 7h10v10" /></>,
  chevronLeft: <polyline points="15 18 9 12 15 6" />,
  chevronRight: <polyline points="9 18 15 12 9 6" />,
  copy: <><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /></>,
  list: <><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></>,
  sliders: <><line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" /><line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" /><line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" /><line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" /></>,
  refresh: <><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" /><path d="M16 16h5v5" /></>,
  menu: <><line x1="4" y1="6" x2="20" y2="6" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="18" x2="20" y2="18" /></>,
  lock: <><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>,
  creditCard: <><rect x="2" y="5" width="20" height="14" rx="2" /><line x1="2" y1="10" x2="22" y2="10" /></>,
  history: <><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l3 2" /></>,
  filter: <><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" /></>,
  bank: <><path d="M3 21h18M4 10h16M6 10v8M10 10v8M14 10v8M18 10v8M12 3 3 8h18L12 3Z" /></>,
  smartphone: <><rect x="5" y="2" width="14" height="20" rx="2" /><line x1="12" y1="18" x2="12.01" y2="18" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2m-7.07-17.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2M20 12h2m-17.07 7.07 1.41-1.41m11.32-11.32 1.41-1.41" /></>,
  moon: <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />,
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></>,
  chevronDown: <polyline points="6 9 12 15 18 9" />,
}

export function Icon({ name, size = 18, strokeWidth = 1.85, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      style={{ flex: 'none' }}
    >
      {ICON_PATHS[name]}
    </svg>
  )
}

const AVATAR_TONES = [
  ['#e0f2fe', '#075985'],
  ['#ffedd5', '#c2410c'],
  ['#ecfdf5', '#047857'],
  ['#fef3c7', '#b45309'],
  ['#f0f9ff', '#0284c7'],
  ['#fce7f3', '#be185d'],
  ['#ede9fe', '#6d28d9'],
  ['#f1f5f9', '#334155'],
]

export function Avatar({ name, size = 36, className = '' }) {
  const str = String(name || '')
  let hash = 0
  for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) | 0
  const [bg, fg] = AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length]
  return (
    <span
      className={'avatar ' + className}
      style={{ width: size, height: size, background: bg, color: fg, fontSize: Math.max(11, Math.round(size * 0.36)) }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  )
}

const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const dismiss = useCallback((id) => setItems((i) => i.filter((x) => x.id !== id)), [])
  const push = useCallback((msg, type = 'ok') => {
    const id = Math.random()
    setItems((i) => [...i, { id, msg, type }])
    setTimeout(() => setItems((i) => i.filter((x) => x.id !== id)), type === 'err' ? 6000 : 3500)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={'toast ' + t.type}>
            <span className="toast-ico">
              <Icon name={t.type === 'err' ? 'alert' : t.type === 'warn' ? 'alert' : 'checkCircle'} size={16} />
            </span>
            <span className="toast-msg">{t.msg}</span>
            <button type="button" className="toast-x" onClick={() => dismiss(t.id)} aria-label="Dismiss">
              <Icon name="x" size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

export function Modal({ title, subtitle, onClose, children, wide, xl, drawer }) {
  useEffect(() => {
    const f = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [onClose])
  if (drawer) {
    return (
      <div className="overlay drawer-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className="drawer" role="dialog" aria-modal="true" aria-label={title}>
          <header>
            <div className="modal-title-wrap">
              <h3>{title}</h3>
              {subtitle && <p>{subtitle}</p>}
            </div>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
              <Icon name="x" size={18} />
            </button>
          </header>
          <div className="body">{children}</div>
        </div>
      </div>
    )
  }
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal' + (wide ? ' wide' : '') + (xl ? ' xl' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <header>
          <div className="modal-title-wrap">
            <h3>{title}</h3>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" size={18} />
          </button>
        </header>
        <div className="body">{children}</div>
      </div>
    </div>
  )
}

export function Field({ label, hint, error, children, className = '' }) {
  return (
    <label className={'field ' + (error ? 'has-error ' : '') + className}>
      {label && <span>{label}</span>}
      {children}
      {error ? (
        <span className="field-err" role="alert">
          <Icon name="alert" size={13} />
          <span>{error}</span>
        </span>
      ) : (
        hint && <small>{hint}</small>
      )}
    </label>
  )
}

/** Friendly inline form validation replacing native browser tooltips ("Please fill in this field"). */
export function useFormValidation() {
  const [errors, setErrors] = useState({})

  const validate = useCallback((form) => {
    if (!form) return true
    const next = {}
    let firstInvalid = null
    const fields = form.querySelectorAll('input, select, textarea')
    for (const el of fields) {
      if (el.disabled || el.type === 'hidden') continue
      const key = el.name || el.getAttribute('data-field') || ''
      if (!key) continue
      if (!el.validity.valid) {
        let msg = 'Please check this field'
        const v = el.validity
        if (v.valueMissing) msg = el.tagName === 'SELECT' ? 'Please select an option' : 'Required — please fill this in'
        else if (v.typeMismatch && el.type === 'email') msg = 'Enter a valid email address'
        else if (v.tooShort) msg = `Must be at least ${el.minLength} characters`
        else if (v.tooLong) msg = `Must be at most ${el.maxLength} characters`
        else if (v.rangeUnderflow) msg = `Value must be at least ${el.min}`
        else if (v.rangeOverflow) msg = `Value cannot exceed ${el.max}`
        else if (v.stepMismatch) msg = 'Enter a valid number'
        next[key] = msg
        if (!firstInvalid) firstInvalid = el
      }
    }
    setErrors(next)
    if (firstInvalid) {
      firstInvalid.focus({ preventScroll: false })
      return false
    }
    return true
  }, [])

  const clear = useCallback((key) => {
    setErrors((prev) => (prev[key] ? { ...prev, [key]: '' } : prev))
  }, [])

  return { errors, setErrors, validate, clear }
}

export function FieldError({ message }) {
  if (!message) return null
  return (
    <span className="field-err" role="alert">
      <Icon name="alert" size={13} />
      <span>{message}</span>
    </span>
  )
}

export function SearchInput({ value, onChange, placeholder = 'Search…', className = '' }) {
  return (
    <div className={'search-box ' + className}>
      <Icon name="search" size={16} className="search-ico" />
      <input
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button type="button" className="search-clear" onClick={() => onChange('')} aria-label="Clear search">
          <Icon name="x" size={14} />
        </button>
      )}
    </div>
  )
}

export const Badge = ({ kind = 'gray', dot = false, children }) => (
  <span className={'badge ' + kind + (dot ? ' with-dot' : '')}>
    {dot && <span className="bdot" />}
    {children}
  </span>
)

export const Spinner = () => <div className="spinner" role="status" aria-label="Loading" />
export const Center = ({ children }) => <div className="center">{children}</div>

/* ---------- Loading Skeletons ---------- */
export function Skeleton({ w = '100%', h = 14, r, className = '', style = {} }) {
  return (
    <span
      className={'skel ' + className}
      aria-hidden="true"
      style={{
        width: typeof w === 'number' ? `${w}px` : w,
        height: typeof h === 'number' ? `${h}px` : h,
        ...(r !== undefined ? { borderRadius: typeof r === 'number' ? `${r}px` : r } : {}),
        ...style,
      }}
    />
  )
}

export function StatCardsSkeleton({ count = 4 }) {
  return (
    <div className={'stats' + (count === 3 ? ' three' : count === 5 ? ' five' : '')} aria-busy="true" aria-label="Loading stats">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card stat">
          <div className="stat-top">
            <Skeleton w="52%" h={13} />
            <Skeleton w={42} h={42} r={12} />
          </div>
          <div className="stack" style={{ gap: 8 }}>
            <Skeleton w="64%" h={26} />
            <Skeleton w="78%" h={12} />
          </div>
        </div>
      ))}
    </div>
  )
}

export function TableSkeleton({ rows = 6, cols = 5, withAvatar = false }) {
  const gridCols = `repeat(${cols}, minmax(0, 1fr))`
  return (
    <div className="skel-table-wrap" aria-busy="true" aria-label="Loading table">
      <div className="skel-tr skel-thead" style={{ gridTemplateColumns: gridCols }}>
        {Array.from({ length: cols }).map((_, c) => (
          <Skeleton key={c} w={c === cols - 1 ? '45%' : '60%'} h={10} style={{ justifySelf: c === cols - 1 ? 'end' : 'start' }} />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="skel-tr" style={{ gridTemplateColumns: gridCols }}>
          {Array.from({ length: cols }).map((_, c) => {
            if (c === 0 && withAvatar) {
              return (
                <div key={c} className="skel-row-cell">
                  <Skeleton w={34} h={34} className="round" style={{ flex: 'none' }} />
                  <div className="stack" style={{ gap: 6, flex: 1 }}>
                    <Skeleton w="72%" h={13} />
                    <Skeleton w="48%" h={10} />
                  </div>
                </div>
              )
            }
            const w = c === 0 ? '70%' : c === cols - 1 ? '50%' : `${55 + ((r + c) % 3) * 14}%`
            return (
              <Skeleton
                key={c}
                w={w}
                h={13}
                style={{ justifySelf: c === cols - 1 ? 'end' : 'start' }}
              />
            )
          })}
        </div>
      ))}
    </div>
  )
}

export function CardGridSkeleton({ count = 6 }) {
  return (
    <div className="cust-grid" aria-busy="true" aria-label="Loading cards">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card cust-card">
          <div className="cust-card-head">
            <Skeleton w={42} h={42} className="round" style={{ flex: 'none' }} />
            <div className="stack" style={{ gap: 6, flex: 1 }}>
              <Skeleton w="62%" h={14} />
              <Skeleton w="44%" h={11} />
            </div>
          </div>
          <div className="stack" style={{ gap: 8 }}>
            <Skeleton w="72%" h={12} />
            <Skeleton w="58%" h={12} />
          </div>
          <div className="cust-card-stats">
            <div className="stack" style={{ gap: 6 }}>
              <Skeleton w="60%" h={10} />
              <Skeleton w="80%" h={16} />
            </div>
            <div className="stack" style={{ gap: 6 }}>
              <Skeleton w="55%" h={10} />
              <Skeleton w="45%" h={16} />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

export function DetailHeroSkeleton() {
  return (
    <div className="skel-hero" aria-busy="true" aria-label="Loading details">
      <div className="cust-hero-main">
        <Skeleton w={62} h={62} r={18} style={{ flex: 'none' }} />
        <div className="stack" style={{ gap: 10 }}>
          <Skeleton w={220} h={24} />
          <Skeleton w={180} h={13} />
        </div>
      </div>
      <div className="row" style={{ gap: 10 }}>
        <Skeleton w={110} h={34} className="round" />
        <Skeleton w={100} h={34} className="round" />
      </div>
    </div>
  )
}

export function DashboardSkeleton() {
  const barHeights = [
    [42, 30], [68, 52], [35, 25], [88, 70], [60, 48], [94, 72], [55, 38],
  ]
  return (
    <div aria-busy="true" aria-label="Loading dashboard">
      <StatCardsSkeleton count={4} />

      <div className="dash-grid">
        <div className="card">
          <div className="card-head">
            <div className="stack" style={{ gap: 6 }}>
              <Skeleton w={150} h={16} />
              <Skeleton w={240} h={12} />
            </div>
            <Skeleton w={140} h={34} className="round" />
          </div>
          <div className="card-body">
            <div className="row" style={{ gap: 16, marginBottom: 12 }}>
              <Skeleton w={70} h={12} />
              <Skeleton w={80} h={12} />
            </div>
            <div className="skel-bars">
              {barHeights.map(([a, b], i) => (
                <div key={i} className="skel-bar-pair">
                  <Skeleton w={22} h={`${a}%`} r="8px 8px 2px 2px" />
                  <Skeleton w={22} h={`${b}%`} r="8px 8px 2px 2px" />
                </div>
              ))}
            </div>
            <div className="chart-x" style={{ marginTop: 6 }}>
              {barHeights.map((_, i) => (
                <Skeleton key={i} w={28} h={11} style={{ margin: '0 auto' }} />
              ))}
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <div className="stack" style={{ gap: 6 }}>
              <Skeleton w={130} h={16} />
              <Skeleton w={180} h={12} />
            </div>
          </div>
          <div className="card-body">
            <div className="donut-wrap">
              <Skeleton w={128} h={128} className="round" style={{ flex: 'none' }} />
              <div className="breakdown-list">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="row-between">
                    <Skeleton w={72} h={13} />
                    <Skeleton w={52} h={16} />
                  </div>
                ))}
              </div>
            </div>
            <div className="method-list">
              <Skeleton w={120} h={11} />
              {[0, 1].map((i) => (
                <div key={i} className="stack" style={{ gap: 6 }}>
                  <div className="row-between">
                    <Skeleton w={95} h={12} />
                    <Skeleton w={58} h={12} />
                  </div>
                  <Skeleton w="100%" h={8} className="round" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="dash-grid bottom">
        <div className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head">
            <div className="stack" style={{ gap: 6 }}>
              <Skeleton w={135} h={16} />
              <Skeleton w={155} h={12} />
            </div>
            <Skeleton w={74} h={28} className="round" />
          </div>
          <TableSkeleton rows={5} cols={4} withAvatar />
        </div>

        <div className="card">
          <div className="card-head">
            <div className="stack" style={{ gap: 6 }}>
              <Skeleton w={130} h={16} />
              <Skeleton w={175} h={12} />
            </div>
            <Skeleton w={74} h={28} className="round" />
          </div>
          <div className="watch-list">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="watch-item">
                <div className="stack" style={{ gap: 7, flex: 1 }}>
                  <Skeleton w="62%" h={13} />
                  <Skeleton w="45%" h={11} />
                  <Skeleton w={150} h={7} className="round" />
                </div>
                <div className="stack" style={{ gap: 6, alignItems: 'flex-end' }}>
                  <Skeleton w={72} h={20} className="round" />
                  <Skeleton w={50} h={11} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export function Empty({ icon = 'invoices', title, hint, action }) {
  return (
    <div className="empty">
      <div className="empty-ico"><Icon name={icon} size={22} /></div>
      <strong>{title}</strong>
      {hint && <p>{hint}</p>}
      {action && <div className="empty-act">{action}</div>}
    </div>
  )
}

export function PageHead({ title, sub, children }) {
  return (
    <div className="pagehead">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children && <div className="row">{children}</div>}
    </div>
  )
}

export function ErrorNote({ message, onRetry }) {
  if (!message) return null
  return (
    <div className="note err">
      <Icon name="alert" size={16} />
      <span>{message}</span>
      {onRetry && <button type="button" className="link" onClick={onRetry}>Retry</button>}
    </div>
  )
}

export const statusKind = { issued: 'blue', paid: 'green', cancelled: 'gray' }

/* ---------- Themed Warning / Confirm Dialog ---------- */
const ConfirmCtx = createContext(async () => false)
export const useConfirm = () => useContext(ConfirmCtx)

export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null) // { title, message, detail, confirmText, cancelText, tone, resolve }

  const confirm = useCallback((opts) => {
    const normalized = typeof opts === 'string' ? { message: opts } : (opts || {})
    return new Promise((resolve) => {
      setState({
        title: normalized.title || (normalized.tone === 'danger' ? 'Are you sure?' : 'Please confirm'),
        message: normalized.message || '',
        detail: normalized.detail || '',
        confirmText: normalized.confirmText || (normalized.tone === 'danger' ? 'Delete' : 'Confirm'),
        cancelText: normalized.cancelText || 'Cancel',
        tone: normalized.tone || 'warn', // 'warn' | 'danger' | 'info'
        resolve,
      })
    })
  }, [])

  const close = useCallback((result) => {
    setState((prev) => {
      if (prev) prev.resolve(result)
      return null
    })
  }, [])

  useEffect(() => {
    if (!state) return
    const onKey = (e) => {
      if (e.key === 'Escape') close(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [state, close])

  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      {state && (
        <div
          className="overlay confirm-overlay"
          onMouseDown={(e) => e.target === e.currentTarget && close(false)}
        >
          <div className={'confirm-dialog tone-' + state.tone} role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
            <div className="confirm-head">
              <div className={'confirm-ico ' + state.tone}>
                <Icon
                  name={state.tone === 'danger' ? 'trash' : state.tone === 'info' ? 'alert' : 'alert'}
                  size={22}
                />
              </div>
              <div className="confirm-copy">
                <h3 id="confirm-title">{state.title}</h3>
                {state.message && <p>{state.message}</p>}
              </div>
              <button type="button" className="icon-btn sm" onClick={() => close(false)} aria-label="Close">
                <Icon name="x" size={16} />
              </button>
            </div>
            {state.detail && (
              <div className={'note ' + (state.tone === 'danger' ? 'err' : state.tone === 'info' ? 'info' : 'warn')} style={{ marginBottom: 0 }}>
                <Icon name="alert" size={15} />
                <span>{state.detail}</span>
              </div>
            )}
            <div className="confirm-actions">
              <button type="button" className="btn" onClick={() => close(false)}>
                {state.cancelText}
              </button>
              <button
                type="button"
                className={'btn ' + (state.tone === 'danger' ? 'danger-solid' : state.tone === 'warn' ? 'orange' : 'primary')}
                onClick={() => close(true)}
                autoFocus
              >
                {state.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmCtx.Provider>
  )
}

/* ---------- Infinite Scroll Sentinel ---------- */
export function InfiniteScrollSentinel({ hasMore, loadingMore, onLoadMore, shown = 0, total = 0, label = 'items' }) {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el || !hasMore || loadingMore) return
    if (typeof IntersectionObserver === 'undefined') return
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) onLoadMore()
      },
      { rootMargin: '260px' },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [hasMore, loadingMore, onLoadMore])

  if (!total && !hasMore) return null

  return (
    <div ref={ref} className="scroll-foot">
      <span className="scroll-count">
        Showing <b>{shown}</b> of <b>{total}</b> {label}
      </span>
      {loadingMore && (
        <span className="scroll-loading">
          <span className="spinner-xs" aria-hidden="true" /> Loading more…
        </span>
      )}
      {!loadingMore && hasMore && (
        <button type="button" className="btn sm soft" onClick={onLoadMore}>
          Load more
        </button>
      )}
      {!hasMore && total > 0 && shown >= total && (
        <span className="scroll-done">All {label} loaded</span>
      )}
    </div>
  )
}

/* ---------- Custom Themed Select Dropdown ---------- */
export function Select({
  value,
  onChange,
  options = [],
  placeholder = 'Select…',
  icon,
  ariaLabel,
  variant = 'default', // 'default' | 'pill' | 'field'
  align = 'left',      // 'left' | 'right'
  invalid = false,
  disabled = false,
  searchable,
  name,
  className = '',
  style,
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIdx, setActiveIdx] = useState(-1)
  const [pos, setPos] = useState(null)
  const triggerRef = useRef(null)
  const menuRef = useRef(null)
  const searchRef = useRef(null)

  const normOptions = useMemo(
    () =>
      options.map((o) =>
        typeof o === 'string'
          ? { value: o, label: o }
          : { value: o.value ?? '', label: o.label, sub: o.sub, subTone: o.subTone, disabled: Boolean(o.disabled), icon: o.icon },
      ),
    [options],
  )

  const selected = useMemo(
    () => normOptions.find((o) => String(o.value) === String(value ?? '')) || null,
    [normOptions, value],
  )

  const useSearch = searchable ?? normOptions.length >= 9

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return normOptions
    return normOptions.filter(
      (o) =>
        String(o.label || '').toLowerCase().includes(q) ||
        String(o.sub || '').toLowerCase().includes(q),
    )
  }, [normOptions, query])

  const updatePos = useCallback(() => {
    const el = triggerRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    const estH = Math.min(310, (filtered.length || 1) * 40 + (useSearch ? 52 : 16))
    const spaceBelow = vh - r.bottom - 10
    const spaceAbove = r.top - 10
    const openUp = spaceBelow < Math.min(estH, 210) && spaceAbove > spaceBelow
    const minW = variant === 'field' ? r.width : Math.max(r.width, 190)
    const width = Math.min(Math.max(r.width, minW), vw - 20)
    let left = align === 'right' ? r.right - width : r.left
    if (left + width > vw - 10) left = vw - width - 10
    if (left < 10) left = 10
    const maxHeight = Math.max(140, Math.min(300, openUp ? spaceAbove - 6 : spaceBelow - 6))
    setPos({
      left,
      width,
      top: openUp ? undefined : r.bottom + 6,
      bottom: openUp ? vh - r.top + 6 : undefined,
      maxHeight,
      openUp,
    })
  }, [filtered.length, useSearch, variant, align])

  useEffect(() => {
    if (!open) return
    updatePos()
    const selIdx = filtered.findIndex((o) => String(o.value) === String(value ?? '') && !o.disabled)
    setActiveIdx(selIdx >= 0 ? selIdx : filtered.findIndex((o) => !o.disabled))
    if (useSearch) {
      requestAnimationFrame(() => searchRef.current?.focus({ preventScroll: true }))
    }

    const onDown = (e) => {
      if (triggerRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return
      setOpen(false)
    }
    const onScroll = (e) => {
      if (menuRef.current?.contains(e.target)) return
      updatePos()
    }
    const onResize = () => updatePos()
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onResize)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('keydown', onKey)
    }
  }, [open, updatePos, useSearch, filtered, value])

  useEffect(() => {
    if (!open) setQuery('')
  }, [open])

  const pick = (opt) => {
    if (opt.disabled) return
    onChange(opt.value)
    setOpen(false)
    triggerRef.current?.focus()
  }

  const move = (dir) => {
    if (!filtered.length) return
    let idx = activeIdx
    for (let i = 0; i < filtered.length; i++) {
      idx = (idx + dir + filtered.length) % filtered.length
      if (!filtered[idx].disabled) {
        setActiveIdx(idx)
        return
      }
    }
  }

  const onKeyDown = (e) => {
    if (disabled) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!open) setOpen(true)
      else move(1)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) setOpen(true)
      else move(-1)
    } else if (e.key === 'Enter' || (e.key === ' ' && !useSearch)) {
      if (open && activeIdx >= 0 && filtered[activeIdx] && !filtered[activeIdx].disabled) {
        e.preventDefault()
        pick(filtered[activeIdx])
      } else if (!open) {
        e.preventDefault()
        setOpen(true)
      }
    }
  }

  const displayLabel = selected ? selected.label : placeholder

  return (
    <div className={'msel ' + variant + (open ? ' open' : '') + (invalid ? ' is-invalid' : '') + (className ? ' ' + className : '')} style={style}>
      {name && <input type="hidden" name={name} value={value ?? ''} />}
      <button
        ref={triggerRef}
        type="button"
        className="msel-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={onKeyDown}
      >
        {(icon || selected?.icon) && (
          <Icon name={selected?.icon || icon} size={14} className="msel-ico" />
        )}
        <span className={'msel-label' + (!selected ? ' is-placeholder' : '')}>
          {displayLabel}
        </span>
        <Icon name="chevronDown" size={14} className="msel-chev" />
      </button>

      {open && pos && createPortal(
        <div
          ref={menuRef}
          className={'msel-menu' + (pos.openUp ? ' up' : '')}
          style={{
            left: pos.left,
            width: pos.width,
            top: pos.top,
            bottom: pos.bottom,
            maxHeight: pos.maxHeight,
          }}
          role="listbox"
          aria-label={ariaLabel || placeholder}
        >
          {useSearch && (
            <div className="msel-search">
              <Icon name="search" size={14} className="msel-search-ico" />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setActiveIdx(0) }}
                onKeyDown={onKeyDown}
                placeholder="Search…"
                aria-label="Filter options"
              />
            </div>
          )}
          <div className="msel-list">
            {!filtered.length ? (
              <div className="msel-empty">No options found</div>
            ) : (
              filtered.map((opt, i) => {
                const isSelected = String(opt.value) === String(value ?? '')
                const isActive = i === activeIdx
                return (
                  <button
                    key={`${opt.value}-${i}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    className={
                      'msel-opt' +
                      (isSelected ? ' selected' : '') +
                      (isActive ? ' active' : '') +
                      (opt.disabled ? ' disabled' : '')
                    }
                    onMouseEnter={() => !opt.disabled && setActiveIdx(i)}
                    onClick={() => pick(opt)}
                  >
                    {opt.icon && <Icon name={opt.icon} size={14} className="msel-opt-ico" />}
                    <span className="msel-opt-main">
                      <span className="msel-opt-lbl">{opt.label}</span>
                      {opt.sub && (
                        <small className={'msel-opt-sub' + (opt.subTone ? ' ' + opt.subTone : '')}>
                          {opt.sub}
                        </small>
                      )}
                    </span>
                    {isSelected && <Icon name="check" size={14} strokeWidth={2.5} className="msel-check" />}
                  </button>
                )
              })
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}

/* ---------- Custom Themed Date Picker ---------- */
const DP_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DP_MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DP_DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

function dpPad(n) { return String(n).padStart(2, '0') }
function dpToYmd(d) { return `${d.getFullYear()}-${dpPad(d.getMonth() + 1)}-${dpPad(d.getDate())}` }
function dpParseYmd(s) {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
function dpFormatLabel(s) {
  const d = dpParseYmd(s)
  if (!d) return ''
  return `${d.getDate()} ${DP_MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`
}

export function DatePicker({
  value = '',
  onChange,
  label,
  placeholder = 'Select date',
  min,
  max,
  ariaLabel,
  align = 'left',
  disabled = false,
  className = '',
}) {
  const [open, setOpen] = useState(false)
  const [viewMode, setViewMode] = useState('days') // 'days' | 'months'
  const [viewDate, setViewDate] = useState(() => dpParseYmd(value) || new Date())
  const [pos, setPos] = useState(null)
  const triggerRef = useRef(null)
  const popRef = useRef(null)

  const todayYmd = useMemo(() => dpToYmd(new Date()), [])

  const updatePos = useCallback(() => {
    const el = triggerRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    const popW = Math.min(286, vw - 20)
    const popH = 318
    const spaceBelow = vh - r.bottom - 10
    const spaceAbove = r.top - 10
    const openUp = spaceBelow < popH && spaceAbove > spaceBelow
    let left = align === 'right' ? r.right - popW : r.left
    if (left + popW > vw - 10) left = vw - popW - 10
    if (left < 10) left = 10
    setPos({
      left,
      width: popW,
      top: openUp ? undefined : r.bottom + 6,
      bottom: openUp ? vh - r.top + 6 : undefined,
      openUp,
    })
  }, [align])

  useEffect(() => {
    if (!open) return
    setViewMode('days')
    setViewDate(dpParseYmd(value) || new Date())
    updatePos()

    const onDown = (e) => {
      if (triggerRef.current?.contains(e.target) || popRef.current?.contains(e.target)) return
      setOpen(false)
    }
    const onScroll = (e) => {
      if (popRef.current?.contains(e.target)) return
      updatePos()
    }
    const onResize = () => updatePos()
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onResize)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('keydown', onKey)
    }
  }, [open, updatePos, value])

  const year = viewDate.getFullYear()
  const month = viewDate.getMonth()

  const cells = useMemo(() => {
    const firstDow = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const daysInPrev = new Date(year, month, 0).getDate()
    const list = []
    for (let i = firstDow - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, daysInPrev - i)
      list.push({ ymd: dpToYmd(d), day: d.getDate(), outside: true })
    }
    for (let dNum = 1; dNum <= daysInMonth; dNum++) {
      const d = new Date(year, month, dNum)
      list.push({ ymd: dpToYmd(d), day: dNum, outside: false })
    }
    const rem = 42 - list.length
    for (let dNum = 1; dNum <= rem; dNum++) {
      const d = new Date(year, month + 1, dNum)
      list.push({ ymd: dpToYmd(d), day: dNum, outside: true })
    }
    return list
  }, [year, month])

  const isDisabledDay = (ymd) => Boolean((min && ymd < min) || (max && ymd > max))

  const pickDate = (ymd) => {
    if (isDisabledDay(ymd)) return
    onChange(ymd)
    setOpen(false)
    triggerRef.current?.focus()
  }

  const clearDate = (e) => {
    e?.stopPropagation()
    onChange('')
    setOpen(false)
  }

  const shiftMonth = (delta) => setViewDate(new Date(year, month + delta, 1))
  const shiftYear = (delta) => setViewDate(new Date(year + delta, month, 1))
  const display = dpFormatLabel(value)

  return (
    <div className={'mdp' + (open ? ' open' : '') + (value ? ' has-val' : '') + (className ? ' ' + className : '')}>
      <button
        ref={triggerRef}
        type="button"
        className="mdp-btn"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel || label || placeholder}
        onClick={() => !disabled && setOpen((o) => !o)}
      >
        {label && <span className="mdp-prefix">{label}</span>}
        <Icon name="calendar" size={14} className="mdp-ico" />
        <span className={'mdp-label' + (!display ? ' is-placeholder' : '')}>
          {display || placeholder}
        </span>
        {value && !disabled && (
          <span
            role="button"
            tabIndex={-1}
            className="mdp-clear"
            aria-label="Clear date"
            onClick={clearDate}
          >
            <Icon name="x" size={12} strokeWidth={2.4} />
          </span>
        )}
      </button>

      {open && pos && createPortal(
        <div
          ref={popRef}
          className={'mdp-pop' + (pos.openUp ? ' up' : '')}
          style={{ left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom }}
          role="dialog"
          aria-label={ariaLabel || 'Calendar'}
        >
          <div className="mdp-head">
            <button
              type="button"
              className="mdp-nav"
              aria-label={viewMode === 'days' ? 'Previous month' : 'Previous year'}
              onClick={() => (viewMode === 'days' ? shiftMonth(-1) : shiftYear(-1))}
            >
              <Icon name="chevronLeft" size={15} />
            </button>
            <button
              type="button"
              className="mdp-title"
              onClick={() => setViewMode((m) => (m === 'days' ? 'months' : 'days'))}
            >
              {viewMode === 'days' ? `${DP_MONTHS[month]} ${year}` : `${year}`}
            </button>
            <button
              type="button"
              className="mdp-nav"
              aria-label={viewMode === 'days' ? 'Next month' : 'Next year'}
              onClick={() => (viewMode === 'days' ? shiftMonth(1) : shiftYear(1))}
            >
              <Icon name="chevronRight" size={15} />
            </button>
          </div>

          {viewMode === 'days' ? (
            <>
              <div className="mdp-weekdays">
                {DP_DAYS.map((d) => <span key={d}>{d}</span>)}
              </div>
              <div className="mdp-grid">
                {cells.map((c) => {
                  const sel = c.ymd === value
                  const tod = c.ymd === todayYmd
                  const dis = isDisabledDay(c.ymd)
                  return (
                    <button
                      key={c.ymd}
                      type="button"
                      disabled={dis}
                      className={
                        'mdp-day' +
                        (c.outside ? ' out' : '') +
                        (tod ? ' today' : '') +
                        (sel ? ' sel' : '')
                      }
                      onClick={() => pickDate(c.ymd)}
                    >
                      {c.day}
                    </button>
                  )
                })}
              </div>
            </>
          ) : (
            <div className="mdp-months">
              {DP_MONTHS_SHORT.map((mName, idx) => (
                <button
                  key={mName}
                  type="button"
                  className={'mdp-month' + (idx === month ? ' sel' : '')}
                  onClick={() => { setViewDate(new Date(year, idx, 1)); setViewMode('days') }}
                >
                  {mName}
                </button>
              ))}
            </div>
          )}

          <div className="mdp-foot">
            <button type="button" className="mdp-foot-btn" onClick={clearDate}>Clear</button>
            <button
              type="button"
              className="mdp-foot-btn primary"
              disabled={isDisabledDay(todayYmd)}
              onClick={() => pickDate(todayYmd)}
            >
              Today
            </button>
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}
