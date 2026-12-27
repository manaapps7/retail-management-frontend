const BASE = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000').replace(/\/$/, '')
const KEY = 'rms_session'

export const session = {
  get() { try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null } },
  set(s) { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* ignore */ } },
  clear() { try { localStorage.removeItem(KEY) } catch { /* ignore */ } },
}

export class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status }
}

let refreshing = null
async function refreshTokens() {
  const s = session.get()
  if (!s?.refresh_token) throw new ApiError('No session', 401)
  const r = await fetch(BASE + '/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: s.refresh_token }),
  })
  if (!r.ok) throw new ApiError('Session expired', 401)
  session.set(await r.json())
}

export async function request(path, { method = 'GET', body, raw = false, auth = true } = {}) {
  const send = () => {
    const s = session.get()
    const headers = {}
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (auth && s) headers.Authorization = 'Bearer ' + s.access_token
    return fetch(BASE + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined })
  }

  let r
  try { r = await send() } catch { throw new ApiError('Cannot reach the server. Is the backend running?', 0) }

  if (r.status === 401 && auth && session.get()) {
    try {
      refreshing = refreshing || refreshTokens().finally(() => { refreshing = null })
      await refreshing
      r = await send()
    } catch {
      session.clear()
      window.dispatchEvent(new Event('rms:logout'))
      throw new ApiError('Session expired. Please log in again.', 401)
    }
  }

  if (!r.ok) {
    let msg = r.statusText || 'Request failed'
    try {
      const j = await r.json()
      if (typeof j.detail === 'string') msg = j.detail
      else if (Array.isArray(j.detail)) msg = j.detail.map((d) => d.msg).join('; ')
    } catch { /* not json */ }
    throw new ApiError(msg, r.status)
  }
  if (raw) return r
  if (r.status === 204) return null
  return r.json()
}

const qs = (o) => {
  const p = new URLSearchParams()
  Object.entries(o || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '' && v !== false) p.set(k, v) })
  const s = p.toString()
  return s ? '?' + s : ''
}

export const api = {
  // auth
  signup: (email, password) => request('/auth/signup', { method: 'POST', body: { email, password }, auth: false }),
  resend: (email) => request('/auth/resend-confirmation', { method: 'POST', body: { email }, auth: false }),
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password }, auth: false }),
  forgotPassword: (email) => request('/auth/forgot-password', { method: 'POST', body: { email }, auth: false }),
  changePassword: (new_password) => request('/auth/change-password', { method: 'POST', body: { new_password } }),
  resetPasswordWithToken: async (access_token, new_password) => {
    let r
    try {
      r = await fetch(BASE + '/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + access_token },
        body: JSON.stringify({ new_password }),
      })
    } catch {
      throw new ApiError('Cannot reach the server. Is the backend running?', 0)
    }
    if (!r.ok) {
      let msg = r.statusText || 'Request failed'
      try {
        const j = await r.json()
        if (typeof j.detail === 'string') msg = j.detail
        else if (Array.isArray(j.detail)) msg = j.detail.map((d) => d.msg).join('; ')
      } catch { /* not json */ }
      throw new ApiError(msg, r.status)
    }
    return r.status === 204 ? null : r.json()
  },
  // user + business
  me: () => request('/users/me'),
  deleteMe: () => request('/users/me', { method: 'DELETE' }),
  createBusiness: (b) => request('/business', { method: 'POST', body: b }),
  updateBusiness: (b) => request('/business', { method: 'PATCH', body: b }),
  // dashboard
  dashboard: (p) => request('/dashboard' + qs(p)),
  // stock
  stock: (p) => request('/stock' + qs(p)),
  stockItem: (id) => request(`/stock/${id}`),
  stockHistory: (p) => request('/stock/history' + qs(p)),
  stockItemHistory: (id, p) => request(`/stock/${id}/history` + qs(p)),
  createStock: (b) => request('/stock', { method: 'POST', body: b }),
  updateStock: (id, b) => request(`/stock/${id}`, { method: 'PATCH', body: b }),
  adjustStock: (id, b) => request(`/stock/${id}/adjust`, { method: 'POST', body: b }),
  deleteStock: (id) => request(`/stock/${id}`, { method: 'DELETE' }),
  // customers
  customers: (p) => request('/customers' + qs(p)),
  customer: (id) => request(`/customers/${id}`),
  customerByPhone: (phone) => request(`/customers/by-phone/${encodeURIComponent(phone)}`),
  createCustomer: (b) => request('/customers', { method: 'POST', body: b }),
  updateCustomer: (id, b) => request(`/customers/${id}`, { method: 'PATCH', body: b }),
  deleteCustomer: (id) => request(`/customers/${id}`, { method: 'DELETE' }),
  customerInvoices: (id, p) => request(`/customers/${id}/invoices` + qs(p)),
  // invoices
  invoices: (p) => request('/invoices' + qs(p)),
  invoice: (id) => request(`/invoices/${id}`),
  createInvoice: (b) => request('/invoices', { method: 'POST', body: b }),
  updateInvoice: (id, b) => request(`/invoices/${id}`, { method: 'PATCH', body: b }),
  cancelInvoice: (id) => request(`/invoices/${id}/cancel`, { method: 'POST' }),
  deleteInvoice: (id) => request(`/invoices/${id}`, { method: 'DELETE' }),
  invoicePdf: (id) => request(`/invoices/${id}/pdf`, { raw: true }),
}
